from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Optional, Dict, Any, List

from database import get_db
from models.application import Application
from models.pipeline import PipelineRun
from models.policy import PolicyRule
from models.sbom import SBOM, SBOMComponent
from models.vulnerability import Vulnerability, VulnerabilityMatch
from models.scan import ScanResult
from utils.auth import verify_runner_or_auth

router = APIRouter()

@router.get("/evaluate")
@router.post("/evaluate")
async def evaluate_gate(
    request: Request,
    build_id: Optional[str] = Query(None),
    application_id: Optional[str] = Query(None),
    format: Optional[str] = Query(None),
    caller: str = Depends(verify_runner_or_auth),
    db: AsyncSession = Depends(get_db)
):
    body_data: Dict[str, Any] = {}
    try:
        if request.headers.get("content-type", "").startswith("application/json"):
            parsed = await request.json()
            if isinstance(parsed, dict):
                body_data = parsed
    except Exception:
        body_data = {}

    target_app_id = application_id or body_data.get("application_id")
    target_build_id = build_id or body_data.get("build_id")

    build_scan: Optional[ScanResult] = None
    if target_build_id:
        p_res = await db.execute(select(PipelineRun).filter(PipelineRun.id == target_build_id))
        pipeline_run = p_res.scalar_one_or_none()
        if pipeline_run and not target_app_id:
            target_app_id = pipeline_run.application_id
        else:
            s_res = await db.execute(select(ScanResult).filter(ScanResult.id == target_build_id))
            build_scan = s_res.scalar_one_or_none()
            if build_scan and not target_app_id:
                target_app_id = build_scan.application_id

    app: Optional[Application] = None
    if target_app_id:
        app_res = await db.execute(select(Application).filter(Application.id == target_app_id))
        app = app_res.scalar_one_or_none()
        if not app:
            app_res = await db.execute(select(Application).filter(Application.name == target_app_id))
            app = app_res.scalar_one_or_none()

    critical_count = 0
    high_count = 0
    violations: List[str] = []

    # Fail closed if no authoritative target application exists in the database
    if not app:
        violations.append("TARGET_NOT_FOUND: Application or build could not be resolved in database (fail-closed).")
    else:
        # Load active policy rules (default fail-closed if rules not yet seeded)
        policy_res = await db.execute(select(PolicyRule))
        policies_by_id = {p.rule_id: p for p in policy_res.scalars().all()}

        def _is_enforced(rule_id: str, default: bool = True) -> bool:
            rule = policies_by_id.get(rule_id)
            return rule.enforced if rule is not None else default

        # Authoritative vulnerability metrics strictly from DB (ignore client vulnerability counts)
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

        if build_scan and build_scan.application_id == app.id:
            critical_count = max(critical_count, build_scan.critical_count or 0)
            high_count = max(high_count, build_scan.high_count or 0)

        if _is_enforced("deny_critical_vulnerabilities") and critical_count > 0:
            violations.append(f"CRITICAL: {critical_count} critical vulnerabilities found (threshold: 0)")
        if _is_enforced("deny_excessive_high_vulnerabilities") and high_count > 5:
            violations.append(f"HIGH: {high_count} high vulnerabilities exceed threshold of 5")

        # Also check DB SBOM component licenses alongside any reported licenses
        sbom_lic_res = await db.execute(
            select(SBOMComponent.license)
            .join(SBOM, SBOM.id == SBOMComponent.sbom_id)
            .filter(SBOM.application_id == app.id)
        )
        db_licenses = {lic for lic in sbom_lic_res.scalars().all() if lic}
        client_licenses = body_data.get("licenses", [])
        all_licenses = db_licenses | (set(client_licenses) if isinstance(client_licenses, list) else set())
        target_env = (app.environment or body_data.get("environment") or "").lower()

        if _is_enforced("deny_banned_licenses"):
            if "AGPL-3.0" in all_licenses:
                violations.append("LICENSE: AGPL-3.0 dependency detected — not permitted in any environment")
            if target_env == "prod" and "GPL-3.0" in all_licenses:
                violations.append("LICENSE: GPL-3.0 dependency detected — not permitted in production")

        secrets = body_data.get("secrets", [])
        if _is_enforced("deny_hardcoded_secrets") and isinstance(secrets, list) and len(secrets) > 0:
            violations.append(f"SECRETS: {len(secrets)} hardcoded secrets detected — all must be removed")

    allowed = len(violations) == 0
    gate_status = "PASS" if allowed else "FAIL"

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

    return Response(content=gate_status, media_type="text/plain")

@router.post("/policy")
async def evaluate_policy_raw(
    payload: Dict[str, Any],
    caller: str = Depends(verify_runner_or_auth),
):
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
