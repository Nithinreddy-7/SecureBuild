from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime

class RemediationWorkflowBase(BaseModel):
    vulnerability_match_id: Optional[str] = None
    application_id: Optional[str] = None
    status: Optional[str] = "Pending"
    strategy: Optional[str] = None
    recommended_version: Optional[str] = None
    current_version: Optional[str] = None
    notes: Optional[str] = None
    pipeline_run_id: Optional[str] = None

class RemediationWorkflowCreate(RemediationWorkflowBase):
    pass

class RemediationWorkflowResponse(RemediationWorkflowBase):
    id: str
    created_at: datetime
    updated_at: datetime
    app: Optional[str] = None
    appEnv: Optional[str] = "Prod"
    cve: Optional[str] = None
    componentName: Optional[str] = None
    currentVersion: Optional[str] = None
    recommendedVersion: Optional[str] = None
    manifestFile: Optional[str] = "package.json"
    breakingRiskScore: Optional[int] = 3
    diffSnippet: Optional[str] = None
    aiExplanation: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True)
