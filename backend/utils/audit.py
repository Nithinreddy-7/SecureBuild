from typing import Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from models.audit import AuditLog

async def record_audit_log(
    db: AsyncSession,
    action: str,
    resource_type: str,
    actor_email: str = "alex.rivera@securebuild.io",
    actor_name: str = "Alex Rivera",
    resource_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    status: str = "SUCCESS",
    ip_address: str = "127.0.0.1"
) -> AuditLog:
    log_entry = AuditLog(
        actor_email=actor_email,
        actor_name=actor_name,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details=details or {},
        ip_address=ip_address,
        status=status
    )
    db.add(log_entry)
    await db.commit()
    return log_entry
