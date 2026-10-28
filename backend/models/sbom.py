import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, JSON, ForeignKey
from sqlalchemy.orm import relationship

from database import Base

def generate_uuid():
    return str(uuid.uuid4())

class SBOM(Base):
    __tablename__ = "sboms"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    application_id = Column(String(36), ForeignKey("applications.id"), nullable=False)
    format = Column(String, nullable=False) # cyclonedx/spdx
    version = Column(String)
    generated_at = Column(DateTime, default=datetime.utcnow)
    content = Column(JSON, nullable=False)
    checksum = Column(String)

    application = relationship("Application", back_populates="sboms")
    components = relationship("SBOMComponent", back_populates="sbom")

class SBOMComponent(Base):
    __tablename__ = "sbom_components"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    sbom_id = Column(String(36), ForeignKey("sboms.id"), nullable=False)
    name = Column(String, nullable=False)
    version = Column(String)
    purl = Column(String)
    type = Column(String) # library/framework/os/container
    license = Column(String)
    supplier = Column(String)

    sbom = relationship("SBOM", back_populates="components")
    vulnerability_matches = relationship("VulnerabilityMatch", back_populates="sbom_component")
