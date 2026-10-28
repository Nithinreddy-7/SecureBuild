from pydantic import BaseModel, ConfigDict
from typing import Optional, List, Dict, Any
from datetime import datetime

class ScanResultBase(BaseModel):
    application_id: str
    scan_type: str
    status: Optional[str] = "pending"
    findings_count: Optional[int] = 0
    critical_count: Optional[int] = 0
    high_count: Optional[int] = 0
    medium_count: Optional[int] = 0
    low_count: Optional[int] = 0
    findings: Optional[Any] = None

class ScanResultCreate(ScanResultBase):
    pass

class ScanResultResponse(ScanResultBase):
    id: str
    started_at: datetime
    completed_at: Optional[datetime] = None
    app_name: Optional[str] = None
    app: Optional[str] = None
    type: Optional[str] = None
    date: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True)
