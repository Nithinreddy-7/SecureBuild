import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, JSON, Boolean
from database import Base

def generate_uuid():
    return str(uuid.uuid4())

class Integration(Base):
    __tablename__ = "integrations"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(100), unique=True, nullable=False) # e.g. "github", "gitlab", "jenkins", "docker", "trivy", "grype", "syft", "semgrep", "gitleaks", "opa", "osv", "nvd"
    title = Column(String(255), nullable=False)
    category = Column(String(100), nullable=False) # "source_control", "ci_cd", "scanner", "intelligence", "policy"
    status = Column(String(50), default="not_configured") # "connected", "not_configured", "error", "installed"
    description = Column(String(500), nullable=True)
    config = Column(JSON, nullable=True) # credentials, URLs, tokens (masked or encrypted)
    last_synced_at = Column(DateTime, nullable=True)
    error_message = Column(String(500), nullable=True)
    is_enabled = Column(Boolean, default=True)
