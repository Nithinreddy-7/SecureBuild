import os
import json
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc

from database import get_db
from models.scan import ScanResult
from models.application import Application
from models.user import User
from schemas.scan import ScanResultResponse
from services.scanner_service import ScannerService
from utils.auth import require_roles, get_current_user, verify_runner_or_auth

router = APIRouter()

MAX_SCAN_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB cap to prevent memory DoS

def enrich_scan(scan: ScanResult, app_name: str = None) -> dict:
    started_iso = scan.started_at.isoformat() if scan.started_at else datetime.utcnow().isoformat()
    return {
        "id": scan.id,
        "application_id": scan.application_id,
        "scan_type": scan.scan_type,
        "status": scan.status.capitalize() if scan.status else "Passed",
        "findings_count": scan.findings_count,
        "critical_count": scan.critical_count,
        "high_count": scan.high_count,
        "medium_count": scan.medium_count,
        "low_count": scan.low_count,
        "findings": scan.findings or {"critical": scan.critical_count, "high": scan.high_count},
        "started_at": scan.started_at,
        "completed_at": scan.completed_at,
        "app_name": app_name or scan.application_id,
        "app": app_name or scan.application_id,
        "type": scan.scan_type.capitalize() if scan.scan_type else "Dependency",
        "date": started_iso
    }

@router.get("/", response_model=List[ScanResultResponse])
async def list_all_scans(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ScanResult, Application.name.label("app_name"))
        .outerjoin(Application, Application.id == ScanResult.application_id)
        .order_by(desc(ScanResult.started_at))
        .offset(skip)
        .limit(limit)
    )
    rows = result.all()
    return [enrich_scan(scan, app_name) for scan, app_name in rows]

@router.post("/trigger/{app_id}", response_model=List[ScanResultResponse])
async def trigger_scan(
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
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    scans = await ScannerService.run_full_scan(db, app.id)
    return [enrich_scan(s, app.name) for s in scans]

@router.post("/trigger-all", response_model=List[ScanResultResponse])
async def trigger_all_scans(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles("security_engineer", "admin", "owner"))
):
    apps_res = await db.execute(select(Application).filter(Application.status != "archived"))
    apps = apps_res.scalars().all()
    all_scans = []
    for app in apps:
        scans = await ScannerService.run_full_scan(db, app.id)
        for s in scans:
            all_scans.append(enrich_scan(s, app.name))
    return all_scans

@router.get("/{scan_id}", response_model=ScanResultResponse)
async def get_scan(
    scan_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ScanResult, Application.name.label("app_name"))
        .outerjoin(Application, Application.id == ScanResult.application_id)
        .filter(ScanResult.id == scan_id)
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Scan not found")
    scan, app_name = row
    return enrich_scan(scan, app_name)

@router.get("/history/{app_id}", response_model=List[ScanResultResponse])
async def get_scan_history(
    app_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    app_res = await db.execute(select(Application).filter(Application.id == app_id))
    app = app_res.scalar_one_or_none()
    app_name = app.name if app else app_id

    result = await db.execute(
        select(ScanResult)
        .filter(ScanResult.application_id == app_id)
        .order_by(desc(ScanResult.started_at))
    )
    scans = result.scalars().all()
    return [enrich_scan(s, app_name) for s in scans]

@router.get("/summary/{app_id}")
async def get_scan_summary(
    app_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ScanResult).filter(ScanResult.application_id == app_id)
    )
    scans = result.scalars().all()
    total_crit = sum(s.critical_count for s in scans)
    total_high = sum(s.high_count for s in scans)
    return {
        "total_scans": len(scans),
        "critical": total_crit,
        "high": total_high
    }

@router.post("/upload")
async def upload_scan_report(
    tool: str = Form(...),
    build_id: Optional[str] = Form(None),
    application_id: Optional[str] = Form(None),
    report: UploadFile = File(...),
    uploader = Depends(verify_runner_or_auth),
    db: AsyncSession = Depends(get_db)
):
    """Receives scan artifacts (Gitleaks, Syft, Semgrep, Grype, Trivy) uploaded by CI pipelines."""
    content = await report.read(MAX_SCAN_UPLOAD_BYTES + 1)
    if len(content) > MAX_SCAN_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Scan report exceeds 10 MB maximum upload limit.")

    crit_count = 0
    high_count = 0
    findings_data = {}

    try:
        data = json.loads(content.decode("utf-8", errors="ignore"))
        if isinstance(data, list):
            crit_count = sum(1 for item in data if isinstance(item, dict) and item.get("Severity", "").upper() == "CRITICAL")
            high_count = sum(1 for item in data if isinstance(item, dict) and item.get("Severity", "").upper() == "HIGH")
            findings_data = {"count": len(data), "items_sample": data[:5]}
        elif isinstance(data, dict):
            findings_data = {"summary": "Ingested scan artifact"}
    except Exception:
        findings_data = {"raw_filename": os.path.basename(report.filename or "report")}

    # Resolve target application strictly (never fall back silently to a hardcoded app)
    target_app_id: Optional[str] = None
    if build_id:
        from models.pipeline import PipelineRun
        p_res = await db.execute(select(PipelineRun).filter(PipelineRun.id == build_id))
        p_run = p_res.scalar_one_or_none()
        if p_run:
            target_app_id = p_run.application_id
    if not target_app_id and application_id:
        app_res = await db.execute(
            select(Application).filter((Application.id == application_id) | (Application.name == application_id))
        )
        app = app_res.scalar_one_or_none()
        if app:
            target_app_id = app.id

    # Create scan record
    scan = ScanResult(
        application_id=target_app_id,
        scan_type=tool.lower(),
        status="failed" if crit_count > 0 else "passed",
        findings_count=crit_count + high_count,
        critical_count=crit_count,
        high_count=high_count,
        findings=findings_data,
        started_at=datetime.utcnow(),
        completed_at=datetime.utcnow()
    )
    db.add(scan)
    await db.commit()
    await db.refresh(scan)

    return {
        "status": "uploaded",
        "tool": tool,
        "build_id": build_id,
        "application_id": target_app_id,
        "scan_id": scan.id,
        "findings": {
            "critical": crit_count,
            "high": high_count
        }
    }

