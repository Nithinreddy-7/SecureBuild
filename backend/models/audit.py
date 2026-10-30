import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, JSON
from database import Base

def generate_uuid():
    return str(uuid.uuid4())

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    actor_email = Column(String(255), nullable=False)
    actor_name = Column(String(255), default="System")
    action = Column(String(100), nullable=False) # e.g. "AUTH_LOGIN", "APP_CREATE", "SCAN_TRIGGER", "GATE_EVALUATE", "REMEDIATION_UPDATE"
    resource_type = Column(String(100), nullable=False) # e.g. "application", "vulnerability", "pipeline", "policy"
    resource_id = Column(String(255), nullable=True)
    details = Column(JSON, nullable=True)
    ip_address = Column(String(50), default="127.0.0.1")
    status = Column(String(50), default="SUCCESS") # SUCCESS, FAILED, BLOCKED
    created_at = Column(DateTime, default=datetime.utcnow)
