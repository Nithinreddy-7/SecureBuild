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
  cwe?: string;
  cvssVector?: string;
  references?: string[];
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
  medium_vulnerabilities?: number;
  low_vulnerabilities?: number;
  open_remediations?: number;
  overall_risk_score?: number;
  cisa_kev_active?: number;
  high_epss_count?: number;
}

export interface IntegrationItem {
  id: string;
  name: string;
  title: string;
  category: 'source_control' | 'ci_cd' | 'scanner' | 'intelligence' | 'policy' | 'container' | string;
  description: string;
  status: 'connected' | 'not_configured' | 'installed' | 'error' | string;
  cli_installed?: boolean;
  cli_path?: string | null;
  api_url?: string | null;
  username?: string | null;
  last_synced_at?: string | null;
  error_message?: string | null;
  requires_credentials?: boolean;
}

export interface PolicyItem {
  id: string;
  rule_id: string;
  name: string;
  description: string;
  category: string;
  severity: string;
  enforced: boolean;
  rego_rule?: string;
  parameters?: Record<string, any>;
  updated_at?: string;
}

export interface AuditLogItem {
  id: string;
  actor_email: string;
  actor_name?: string;
  action: string;
  resource_type: string;
  resource_id?: string | null;
  details?: Record<string, any>;
  ip_address?: string;
  status: 'SUCCESS' | 'FAILED' | 'BLOCKED' | string;
  created_at: string;
}

export interface AttackSurfaceAsset {
  id: string;
  name: string;
  repository: string;
  environment: string;
  criticality: string;
  risk_score: number;
  port: number;
  protocol: string;
  exposure: string;
  endpoint: string;
  technologies_count: number;
  is_public?: boolean;
  total_vulnerabilities?: number;
  critical_vulnerabilities?: number;
  high_vulnerabilities?: number;
  vulnerabilities: {
    critical: number;
    high: number;
    total: number;
  };
  status: string;
}

export interface AttackSurfaceData {
  summary: {
    total_assets: number;
    tier1_critical_assets: number;
    total_endpoints: number;
    public_facing: number;
    internal_mesh: number;
    public_assets?: number;
    internal_assets?: number;
    total_exposed_ports?: number;
    high_criticality_assets?: number;
  };
  assets: AttackSurfaceAsset[];
}

export interface MonitoringData {
  engine_status: string;
  last_scan_completed_at: string;
  next_scheduled_run: string;
  monitoring_frequency: string;
  advisory_feeds: {
    feed: string;
    status: string;
    latency_ms: number;
    last_sync: string;
    records_tracked: string;
  }[];
  applications_requiring_rescan?: {
    id: string;
    name: string;
    environment: string;
    last_scanned: string | null;
    urgency: string;
  }[];
  rescan_needed?: {
    id: string;
    name: string;
    environment: string;
    last_scanned: string | null;
    urgency: string;
  }[];
  recent_advisories?: {
    cve_id: string;
    title?: string;
    summary?: string;
    severity: string;
    published_at?: string;
  }[];
  recent_discoveries?: {
    id?: string;
    cve_id: string;
    title?: string;
    summary?: string;
    severity: string;
    published_at?: string;
  }[];
  metrics?: {
    monitored_apps_count: number;
    pending_rescan_count: number;
    drift_alerts_24h: number;
    blocked_deployments_24h: number;
  };
}

export interface TeamMember {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'admin' | 'security_engineer' | 'developer' | 'viewer' | string;
  organization: string;
  avatar: string;
  two_factor_enabled: boolean;
  created_at: string;
  last_login_at?: string;
}
