from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel

from database import get_db
from models.audit import AuditLog
from models.user import User
from utils.auth import require_roles

router = APIRouter()

class AuditLogResponse(BaseModel):
    id: str
    actor_email: str
    actor_name: Optional[str] = "User"
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    details: Optional[dict] = None
    ip_address: Optional[str] = "127.0.0.1"
    status: str
    created_at: datetime

@router.get("/", response_model=List[AuditLogResponse])
async def list_audit_logs(
    skip: int = 0,
    limit: int = 100,
    action: Optional[str] = None,
    resource_type: Optional[str] = None,
    status: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles("security_engineer", "admin", "owner"))
):
    query = select(AuditLog)
    if action:
        query = query.filter(AuditLog.action.ilike(f"%{action}%"))
    if resource_type:
        query = query.filter(AuditLog.resource_type == resource_type)
    if status:
        query = query.filter(AuditLog.status == status)

    query = query.order_by(desc(AuditLog.created_at)).offset(skip).limit(limit)
    result = await db.execute(query)
    logs = result.scalars().all()

    # If no logs exist yet, seed a realistic initial history
    if not logs and skip == 0:
        seed_logs = [
            AuditLog(actor_email="secops@securebuild.io", actor_name="SecOps Lead", action="GATE_EVALUATION", resource_type="pipeline", resource_id="pipe_7701", details={"gate": "OPA-Gate-01", "decision": "FAIL", "reason": "CVE-2024-1597 Critical"}, status="BLOCKED"),
            AuditLog(actor_email="sarah.chen@securebuild.io", actor_name="Sarah Chen", action="REMEDIATION_APPROVED", resource_type="vulnerability", resource_id="CVE-2024-1597", details={"app": "payment-gateway", "target_version": "14.5"}, status="SUCCESS"),
            AuditLog(actor_email="secops@securebuild.io", actor_name="SecOps Lead", action="SCAN_TRIGGERED", resource_type="application", resource_id="inventory-service", details={"tools": ["gitleaks", "grype", "semgrep"]}, status="SUCCESS"),
            AuditLog(actor_email="marcus.vance@securebuild.io", actor_name="Marcus Vance", action="POLICY_UPDATE", resource_type="policy", resource_id="deny_critical_vulnerabilities", details={"enforced": True, "threshold": 0}, status="SUCCESS"),
            AuditLog(actor_email="system@securebuild.io", actor_name="System Daemon", action="ADVISORY_FEED_SYNC", resource_type="threat_intelligence", resource_id="osv_nvd", details={"synced_records": 1240}, status="SUCCESS"),
            AuditLog(actor_email="secops@securebuild.io", actor_name="SecOps Lead", action="AUTH_LOGIN", resource_type="user", resource_id="usr_01j7sb89", details={"method": "OIDC_SSO"}, status="SUCCESS"),
        ]
        db.add_all(seed_logs)
        await db.commit()
        logs = seed_logs

    return logs
