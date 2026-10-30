import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, JSON, Boolean, Integer
from database import Base

def generate_uuid():
    return str(uuid.uuid4())

class PolicyRule(Base):
    __tablename__ = "policy_rules"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    rule_id = Column(String(100), unique=True, nullable=False) # e.g. "deny_critical_vulnerabilities"
    name = Column(String(255), nullable=False)
    description = Column(String(500), nullable=True)
    category = Column(String(100), default="vulnerability") # vulnerability, license, secret, container, sbom
    severity = Column(String(50), default="high") # critical, high, medium, low
    enforced = Column(Boolean, default=True)
    rego_rule = Column(String(500), nullable=True)
    parameters = Column(JSON, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
