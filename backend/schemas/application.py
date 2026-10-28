from pydantic import BaseModel, ConfigDict
from typing import Optional, List, Dict, Any
from datetime import datetime

class ApplicationBase(BaseModel):
    name: str
    repository_url: str
    description: Optional[str] = None
    environment: Optional[str] = "dev"
    status: Optional[str] = "active"
    language: Optional[str] = None
    framework: Optional[str] = None

class ApplicationCreate(ApplicationBase):
    pass

class ApplicationUpdate(BaseModel):
    name: Optional[str] = None
    repository_url: Optional[str] = None
    description: Optional[str] = None
    environment: Optional[str] = None
    status: Optional[str] = None
    language: Optional[str] = None
    framework: Optional[str] = None

class ApplicationResponse(ApplicationBase):
    id: str
    created_at: datetime
    updated_at: datetime
    risk_score: Optional[float] = 0.0
    riskScore: Optional[float] = 0.0
    vuln_count: Optional[Dict[str, int]] = None
    vulnCount: Optional[Dict[str, int]] = None
    last_scan_date: Optional[str] = None
    lastScanDate: Optional[str] = None
    cloud_provider: Optional[str] = "AWS"
    cloudProvider: Optional[str] = "AWS"
    compliance: Optional[List[str]] = None
    
    model_config = ConfigDict(from_attributes=True)
