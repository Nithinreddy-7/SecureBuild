import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, JSON, ForeignKey, Float, Integer
from sqlalchemy.orm import relationship

from database import Base

def generate_uuid():
    return str(uuid.uuid4())

class Application(Base):
    __tablename__ = "applications"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String, index=True, nullable=False)
    repository_url = Column(String, nullable=False)
    description = Column(String)
    environment = Column(String) # dev/staging/prod
    status = Column(String, default="active") # active/inactive/archived
    language = Column(String)
    framework = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    sboms = relationship("SBOM", back_populates="application")
    scans = relationship("ScanResult", back_populates="application")
    vulnerability_matches = relationship("VulnerabilityMatch", back_populates="application")
    remediation_workflows = relationship("RemediationWorkflow", back_populates="application")
    pipeline_runs = relationship("PipelineRun", back_populates="application")
