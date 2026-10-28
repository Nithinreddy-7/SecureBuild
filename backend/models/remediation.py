import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, JSON, ForeignKey
from sqlalchemy.orm import relationship

from database import Base

def generate_uuid():
    return str(uuid.uuid4())

class RemediationWorkflow(Base):
    __tablename__ = "remediation_workflows"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    vulnerability_match_id = Column(String(36), ForeignKey("vulnerability_matches.id"))
    application_id = Column(String(36), ForeignKey("applications.id"))
    status = Column(String, default="pending") # pending/in_progress/testing/validated/deployed/failed
    strategy = Column(String) # update_dependency/patch/workaround/accept_risk
    recommended_version = Column(String)
    current_version = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    notes = Column(String)
    pipeline_run_id = Column(String(36), ForeignKey("pipeline_runs.id"), nullable=True)

    vulnerability_match = relationship("VulnerabilityMatch", back_populates="remediation_workflows")
    application = relationship("Application", back_populates="remediation_workflows")
    pipeline_run = relationship("PipelineRun")
