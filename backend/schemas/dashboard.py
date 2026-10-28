from pydantic import BaseModel
from typing import List, Dict, Any

class DashboardOverview(BaseModel):
    total_applications: int
    total_vulnerabilities: int
    critical_vulnerabilities: int
    high_vulnerabilities: int
    active_remediations: int

class TrendData(BaseModel):
    date: str
    count: int

class RiskMatrixEntry(BaseModel):
    application_name: str
    environment: str
    risk_score: float

class ComplianceSummary(BaseModel):
    compliant_apps: int
    non_compliant_apps: int
    unknown_apps: int
