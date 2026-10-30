from pydantic import BaseModel, ConfigDict
from typing import Optional, List, Dict, Any
from datetime import datetime

class PipelineRunBase(BaseModel):
    application_id: str
    pipeline_type: str
    trigger: str
    status: Optional[str] = "pending"
    stages: Optional[Any] = None
    artifacts: Optional[Any] = None

class PipelineRunCreate(PipelineRunBase):
    pass

class PipelineRunResponse(PipelineRunBase):
    id: str
    started_at: datetime
    completed_at: Optional[datetime] = None
    app_name: Optional[str] = None
    app: Optional[str] = None
    duration: Optional[str] = "4m 15s"
    type: Optional[str] = None
    errorSnippet: Optional[Any] = None
    
    model_config = ConfigDict(from_attributes=True)
