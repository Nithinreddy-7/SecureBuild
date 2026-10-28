from pydantic import BaseModel, ConfigDict
from typing import Optional, List, Dict, Any
from datetime import datetime

class SBOMComponentBase(BaseModel):
    name: str
    version: Optional[str] = None
    purl: Optional[str] = None
    type: Optional[str] = None
    license: Optional[str] = None
    supplier: Optional[str] = None
    vuln_count: Optional[int] = 0
    vulnCount: Optional[int] = 0

class SBOMComponentResponse(SBOMComponentBase):
    id: str
    sbom_id: str
    
    model_config = ConfigDict(from_attributes=True)

class SBOMBase(BaseModel):
    format: str
    version: Optional[str] = None
    checksum: Optional[str] = None

class SBOMCreate(BaseModel):
    application_id: str
    content: Dict[str, Any]
    format: str = "cyclonedx"

class SBOMResponse(SBOMBase):
    id: str
    application_id: str
    generated_at: datetime
    content: Optional[Dict[str, Any]] = None
    
    model_config = ConfigDict(from_attributes=True)
