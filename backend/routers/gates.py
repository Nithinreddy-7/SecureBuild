from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Optional, Dict, Any, List
import json

from database import get_db
from models.application import Application
from models.pipeline import PipelineRun
from models.vulnerability import Vulnerability, VulnerabilityMatch
from models.scan import ScanResult

router = APIRouter()

@router.get("/evaluate")
@router.post("/evaluate")
async def evaluate_gate(
    request: Request,
    build_id: Optional[str] = Query(None),
    application_id: Optional[str] = Query(None),
    format: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    # Try parsing body if available
    body_data = {}
    try:
        if request.headers.get("content-type", "").startswith("application/json"):
            body_data = await request.json()
    except Exception:
        body_data = {}

    target_app_id = application_id or body_data.get("application_id")
    target_build_id = build_id or body_data.get("build_id")

    # If build_id provided but no app_id, look up application from PipelineRun or ScanResult
    if target_build_id and not target_app_id:
        p_res = await db.execute(select(PipelineRun).filter(PipelineRun.id == target_build_id))
        pipeline_run = p_res.scalar_one_or_none()
        if pipeline_run:
            target_app_id = pipeline_run.application_id
        else:
            s_res = await db.execute(select(ScanResult).filter(ScanResult.id == target_build_id))
            scan_run = s_res.scalar_one_or_none()
            if scan_run:
                target_app_id = scan_run.application_id

    # If target_app_id is an app name like 'payment-gateway', resolve to ID
    app = None
    if target_app_id:
        app_res = await db.execute(select(Application).filter(Application.id == target_app_id))
        app = app_res.scalar_one_or_none()
        if not app:
            app_res = await db.execute(select(Application).filter(Application.name == target_app_id))
            app = app_res.scalar_one_or_none()

    critical_count = 0
    high_count = 0
    violations: List[str] = []

    # Authoritative vulnerability metrics: query the database whenever an application is targeted
    if app:
        # Query open vulnerabilities for this application from the database
        query = (
            select(Vulnerability.severity, func.count(Vulnerability.id))
            .join(VulnerabilityMatch, VulnerabilityMatch.vulnerability_id == Vulnerability.id)
            .filter(VulnerabilityMatch.application_id == app.id)
            .filter(VulnerabilityMatch.status == "open")
            .group_by(Vulnerability.severity)
        )
        res = await db.execute(query)
        counts = {row[0].lower(): row[1] for row in res.all() if row[0]}
        critical_count = counts.get("critical", 0)
        high_count = counts.get("high", 0)
    elif "vulnerabilities" in body_data and isinstance(body_data["vulnerabilities"], dict):
        # Only use payload parameters for synthetic gate simulation when no application is targeted
        critical_count = body_data["vulnerabilities"].get("critical", 0)
        high_count = body_data["vulnerabilities"].get("high", 0)

    # Evaluate rules from policies/security-gates.rego
    if critical_count > 0:
        violations.append(f"CRITICAL: {critical_count} critical vulnerabilities found (threshold: 0)")
    if high_count > 5:
        violations.append(f"HIGH: {high_count} high vulnerabilities exceed threshold of 5")

    # Check secrets if provided
    secrets = body_data.get("secrets", [])
    if isinstance(secrets, list) and len(secrets) > 0:
        violations.append(f"SECRETS: {len(secrets)} hardcoded secrets detected — all must be removed")

    # Check prohibited licenses
    licenses = body_data.get("licenses", [])
    if isinstance(licenses, list):
        if "AGPL-3.0" in licenses:
            violations.append("LICENSE: AGPL-3.0 dependency detected — not permitted in any environment")
        if body_data.get("environment") == "prod" and "GPL-3.0" in licenses:
            violations.append("LICENSE: GPL-3.0 dependency detected — not permitted in production")

    allowed = len(violations) == 0
    gate_status = "PASS" if allowed else "FAIL"

    # Determine response format
    accept_header = request.headers.get("accept", "")
    wants_json = format == "json" or "application/json" in accept_header

    if wants_json:
        return {
            "gate_status": gate_status,
            "status": gate_status,
            "allowed": allowed,
            "violations": violations,
            "summary": {
                "critical": critical_count,
                "high": high_count,
                "application_id": app.id if app else target_app_id,
                "application_name": app.name if app else None,
                "build_id": target_build_id,
            }
        }
    
    # Default for CI/CD curl scripts is plain text (PASS / FAIL)
    return Response(content=gate_status, media_type="text/plain")

@router.post("/policy")
async def evaluate_policy_raw(payload: Dict[str, Any]):
    """Direct evaluator for OPA security gate schema testing."""
    vulns = payload.get("vulnerabilities", {})
    critical_count = vulns.get("critical", 0)
    high_count = vulns.get("high", 0)
    medium_count = vulns.get("medium", 0)
    secrets = payload.get("secrets", [])
    licenses = payload.get("licenses", [])
    env = payload.get("environment", "staging")

    violations = []
    if critical_count > 0:
        violations.append(f"CRITICAL: {critical_count} critical vulnerabilities found (threshold: 0)")
    if high_count > 5:
        violations.append(f"HIGH: {high_count} high vulnerabilities exceed threshold of 5")
    if medium_count > 20:
        violations.append(f"MEDIUM: {medium_count} medium vulnerabilities exceed threshold of 20")
    if len(secrets) > 0:
        violations.append(f"SECRETS: {len(secrets)} hardcoded secrets detected — all must be removed")
    if "AGPL-3.0" in licenses:
        violations.append("LICENSE: AGPL-3.0 dependency detected — not permitted in any environment")
    if env == "prod" and "GPL-3.0" in licenses:
        violations.append("LICENSE: GPL-3.0 dependency detected — not permitted in production")

    allowed = len(violations) == 0
    return {
        "allow": allowed,
        "gate_status": "PASS" if allowed else "FAIL",
        "violations": violations
    }
