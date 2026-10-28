export type Severity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Info';
export type Environment = 'Prod' | 'Staging' | 'Dev';
export type Status = 'Active' | 'Resolved' | 'In Progress' | 'New';

export interface Application {
  id: string;
  name: string;
  environment: Environment | string;
  language: string;
  framework?: string;
  description?: string;
  repository_url?: string;
  riskScore: number;
  lastScanDate: string;
  cloudProvider?: 'AWS' | 'GCP' | 'Azure' | string;
  compliance?: string[];
  vulnCount: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
}

export interface Vulnerability {
  id: string;
  cveId: string;
  cve_id?: string;
  title: string;
  severity: Severity | string;
  cvss: number;
  epss?: number;
  epssPercentile?: number;
  cisaKev?: boolean;
  affectedAppsCount: number;
  status: Status | string;
  publishedDate: string;
  component?: string;
  recommendedVersion?: string;
  currentVersion?: string;
  description?: string;
}

export interface DashboardStats {
  totalApps: number;
  activeVulnerabilities: number;
  criticalVulnerabilities: number;
  highVulnerabilities?: number;
  mediumVulnerabilities?: number;
  lowVulnerabilities?: number;
  openRemediations: number;
  overallRiskScore: number;
  cisaKevActive: number;
  highEpssCount: number;
  total_apps?: number;
  active_vulnerabilities?: number;
  critical_vulnerabilities?: number;
  high_vulnerabilities?: number;
  open_remediations?: number;
  overall_risk_score?: number;
  cisa_kev_active?: number;
  high_epss_count?: number;
}
