import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, JSON, ForeignKey
from sqlalchemy.orm import relationship

from database import Base

def generate_uuid():
    return str(uuid.uuid4())

class PipelineRun(Base):
    __tablename__ = "pipeline_runs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    application_id = Column(String(36), ForeignKey("applications.id"))
    pipeline_type = Column(String) # jenkins/gitlab
    trigger = Column(String) # manual/webhook/remediation
    status = Column(String, default="pending") # pending/running/success/failed
    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime)
    stages = Column(JSON)
    artifacts = Column(JSON)

    application = relationship("Application", back_populates="pipeline_runs")
