from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, func
from sqlalchemy.orm.attributes import flag_modified
from typing import List, Dict, Any, Optional
import uuid
import asyncio
from datetime import datetime

from database import get_db, AsyncSessionLocal
from models.pipeline import PipelineRun
from models.application import Application
from models.vulnerability import Vulnerability, VulnerabilityMatch
from models.user import User
from schemas.pipeline import PipelineRunResponse
from utils.auth import require_roles
from utils.audit import record_audit_log

router = APIRouter()

STANDARD_STAGE_NAMES = [
    "checkout",
    "secret-scan",
    "sbom-generation",
    "sast-scan",
    "dependency-scan",
    "build",
    "container-scan",
    "test",
    "security-gate",
    "deploy"
]

STAGE_DURATIONS = {
    "checkout": 5,
    "secret-scan": 12,
    "sbom-generation": 18,
    "sast-scan": 45,
    "dependency-scan": 30,
    "build": 60,
    "container-scan": 25,
    "test": 120,
    "security-gate": 5,
    "deploy": 30
}

def create_initial_stages(active_index: int = 0) -> List[Dict[str, Any]]:
    stages = []
    for idx, name in enumerate(STANDARD_STAGE_NAMES):
        if idx < active_index:
            st = "success"
        elif idx == active_index:
            st = "running"
        else:
            st = "pending"
        stages.append({
            "name": name,
            "status": st,
            "duration_s": STAGE_DURATIONS.get(name, 15)
        })
    return stages

def normalize_stages(raw_stages: Any, run_status: str) -> List[Dict[str, Any]]:
    st_lower = (run_status or "running").lower()
    
    # If stages is already a list of dicts with name & status
    if isinstance(raw_stages, list) and len(raw_stages) > 0 and isinstance(raw_stages[0], dict):
        normalized = []
        for s in raw_stages:
            normalized.append({
                "name": s.get("name", ""),
                "status": s.get("status", "pending"),
                "duration_s": s.get("duration_s", STAGE_DURATIONS.get(s.get("name", ""), 15))
            })
        return normalized

    # If stages is list of strings or None
    raw_names = raw_stages if (isinstance(raw_stages, list) and all(isinstance(x, str) for x in raw_stages)) else STANDARD_STAGE_NAMES
    
    stages = []
    failed_target_idx = 8 if st_lower == "failed" else -1 # default fail at security-gate

    for idx, name in enumerate(STANDARD_STAGE_NAMES):
        if st_lower == "success":
            status = "success"
        elif st_lower == "failed":
            if idx < failed_target_idx:
                status = "success"
            elif idx == failed_target_idx:
                status = "failed"
            else:
                status = "pending"
        elif st_lower == "running":
            if idx < 4:
                status = "success"
            elif idx == 4:
                status = "running"
            else:
                status = "pending"
        else:
            status = "pending"

        stages.append({
            "name": name,
            "status": status,
            "duration_s": STAGE_DURATIONS.get(name, 15)
        })
    return stages

def enrich_pipeline(run: PipelineRun, app_name: str = None) -> dict:
    run_status = (run.status or "Running").capitalize()
    stages = normalize_stages(run.stages, run_status)
    display_app = app_name or run.application_id

    # Compute duration
    dur_str = "3m 42s"
    if run.started_at:
        end_time = run.completed_at or datetime.utcnow()
        diff = max(0, int((end_time - run.started_at).total_seconds()))
        mins = diff // 60
        secs = diff % 60
        dur_str = f"{mins}m {secs:02d}s"

    # Identify failed stage if failed
    error_snippet = None
    if run_status.lower() == "failed":
        failed_stage = next((s["name"] for s in stages if s.get("status") == "failed"), "security-gate")
        is_gate_failure = failed_stage == "security-gate"
        
        error_snippet = {
            "stage": failed_stage,
            "exitCode": 1,
            "policyViolated": f"OPA-Gate-01: Critical vulnerabilities found in {display_app} (threshold: 0)" if is_gate_failure else f"Build process failed during {failed_stage}",
            "lines": [
                f"[INFO] Starting OPA Security Gate Policy Evaluation for {display_app}...",
                f"[SCAN] Ingested CycloneDX SBOM: 45 components verified",
                f"[FAIL] High-risk vulnerability match detected in transitive dependency:",
                f"       ├─ Package: postgresql-client@14.0 (PURL: pkg:generic/postgresql-client@14.0)",
                f"       ├─ CVE-ID: CVE-2024-1597 | CVSS: 9.8 (CRITICAL)",
                f"       └─ Policy: policies/security-gates.rego:24 - deny_critical_vulnerabilities",
                f"[ERROR] Execution aborted: Build blocked by SecureBuild Admission Controller.",
                f"[ERROR] Process completed with exit code 1."
            ] if is_gate_failure else [
                f"[INFO] Executing pipeline stage: {failed_stage}",
                f"[ERROR] Subprocess exited with status 1.",
                f"[ERROR] Build step failed. See job runner artifacts for complete output."
            ]
        }

    return {
        "id": run.id,
        "application_id": run.application_id,
        "pipeline_type": run.pipeline_type,
        "trigger": run.trigger,
        "status": run_status,
        "stages": stages,
        "artifacts": run.artifacts or [
            {"name": "sbom.json", "type": "sbom", "size_kb": 245},
            {"name": "trivy-report.json", "type": "scan-report", "size_kb": 89},
            {"name": "grype-report.json", "type": "scan-report", "size_kb": 67}
        ],
        "started_at": run.started_at,
        "completed_at": run.completed_at,
        "app_name": display_app,
        "app": display_app,
        "duration": dur_str,
        "type": (run.pipeline_type or "GitLab").capitalize(),
        "errorSnippet": error_snippet
    }

async def simulate_pipeline_run(run_id: str, app_id: str):
    """Background simulator that advances pipeline stages realistically."""
    await asyncio.sleep(2)
    async with AsyncSessionLocal() as session:
        # Check if the app has critical vulnerabilities
        vuln_res = await session.execute(
            select(func.count(Vulnerability.id))
            .join(VulnerabilityMatch, VulnerabilityMatch.vulnerability_id == Vulnerability.id)
            .filter(VulnerabilityMatch.application_id == app_id)
            .filter(VulnerabilityMatch.status == "open")
            .filter(Vulnerability.severity == "critical")
        )
        has_critical = (vuln_res.scalar() or 0) > 0

        # Retrieve the run
        r = await session.get(PipelineRun, run_id)
        if not r:
            return

        # Advance stages step by step
        stages = create_initial_stages(active_index=0)
        target_fail_idx = 8 if has_critical else -1 # 8 is security-gate

        for step in range(len(STANDARD_STAGE_NAMES)):
            if target_fail_idx != -1 and step == target_fail_idx:
                # Fail at security gate
                for i in range(step):
                    stages[i]["status"] = "success"
                stages[step]["status"] = "failed"
                for i in range(step + 1, len(STANDARD_STAGE_NAMES)):
                    stages[i]["status"] = "pending"
                
                r.stages = stages
                r.status = "failed"
                r.completed_at = datetime.utcnow()
                flag_modified(r, "stages")
                await session.commit()
                return

            # Advance current stage
            for i in range(step):
                stages[i]["status"] = "success"
            stages[step]["status"] = "running"
            for i in range(step + 1, len(STANDARD_STAGE_NAMES)):
                stages[i]["status"] = "pending"
            
            r.stages = stages
            flag_modified(r, "stages")
            await session.commit()
            await asyncio.sleep(1.5)

        # All completed successfully
        for s in stages:
            s["status"] = "success"
        r.stages = stages
        r.status = "success"
        r.completed_at = datetime.utcnow()
        flag_modified(r, "stages")
        await session.commit()

@router.get("/", response_model=List[PipelineRunResponse])
async def list_pipelines(skip: int = 0, limit: int = 50, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(PipelineRun, Application.name.label("app_name"))
        .outerjoin(Application, Application.id == PipelineRun.application_id)
        .order_by(desc(PipelineRun.started_at))
        .offset(skip)
        .limit(limit)
    )
    rows = result.all()
    return [enrich_pipeline(run, app_name) for run, app_name in rows]

@router.post("/trigger/{app_id}", response_model=PipelineRunResponse)
async def trigger_pipeline(
    app_id: str,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles("developer", "security_engineer", "admin", "owner"))
):
    app_res = await db.execute(select(Application).filter(Application.id == app_id))
    app = app_res.scalar_one_or_none()
    if not app:
        app_res = await db.execute(select(Application).filter(Application.name == app_id))
        app = app_res.scalar_one_or_none()
    if not app and app_id.startswith("app-"):
        try:
            idx = int(app_id.replace("app-", "")) - 1
            all_apps = (await db.execute(select(Application).order_by(Application.created_at))).scalars().all()
            if 0 <= idx < len(all_apps):
                app = all_apps[idx]
        except ValueError:
            pass
    target_id = app.id if app else app_id
    app_name = app.name if app else app_id

    initial_stages = create_initial_stages(active_index=0)

    run = PipelineRun(
        application_id=target_id,
        pipeline_type="gitlab",
        trigger="Manual Trigger (Dashboard)",
        status="running",
        stages=initial_stages,
        started_at=datetime.utcnow()
    )
    db.add(run)
    await db.commit()
    await db.refresh(run)

    # Spawn background progression
    background_tasks.add_task(simulate_pipeline_run, run.id, target_id)

    return enrich_pipeline(run, app_name)

@router.post("/{run_id}/rerun", response_model=PipelineRunResponse)
@router.post("/rerun/{run_id}", response_model=PipelineRunResponse)
async def rerun_pipeline(
    run_id: str,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles("developer", "security_engineer", "admin", "owner"))
):
    result = await db.execute(
        select(PipelineRun, Application.name.label("app_name"))
        .outerjoin(Application, Application.id == PipelineRun.application_id)
        .filter(PipelineRun.id == run_id)
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Pipeline run not found")
    run, app_name = row

    # Reset stages and status
    run.status = "running"
    run.started_at = datetime.utcnow()
    run.completed_at = None
    run.stages = create_initial_stages(active_index=0)
    await db.commit()
    await db.refresh(run)

    background_tasks.add_task(simulate_pipeline_run, run.id, run.application_id)

    return enrich_pipeline(run, app_name)

@router.get("/{run_id}", response_model=PipelineRunResponse)
async def get_pipeline_run(run_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(PipelineRun, Application.name.label("app_name"))
        .outerjoin(Application, Application.id == PipelineRun.application_id)
        .filter(PipelineRun.id == run_id)
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Pipeline run not found")
    run, app_name = row
    return enrich_pipeline(run, app_name)

@router.get("/history/{app_id}", response_model=List[PipelineRunResponse])
async def get_pipeline_history(app_id: str, db: AsyncSession = Depends(get_db)):
    app_res = await db.execute(select(Application).filter(Application.id == app_id))
    app = app_res.scalar_one_or_none()
    app_name = app.name if app else app_id

    result = await db.execute(
        select(PipelineRun)
        .filter(PipelineRun.application_id == app_id)
        .order_by(desc(PipelineRun.started_at))
    )
    runs = result.scalars().all()
    return [enrich_pipeline(r, app_name) for r in runs]
