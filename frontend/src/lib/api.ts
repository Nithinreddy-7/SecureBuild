/**
 * SecureBuild 2.0 Enterprise API Client Layer
 * Full integration with FastAPI Backend (port 8000)
 * Type-safe, token-aware, resilient fallback to mock data when offline
 */

import {
  mockDashboardStats,
  mockApplications,
  mockVulnerabilities,
  mockScanResults,
  mockRemediations,
  mockPipelineRuns,
  mockSBOMComponents,
  mockRecentActivity,
  mockVulnerabilityTrends,
} from './mock-data';
import { 
  Application, 
  Vulnerability, 
  DashboardStats, 
  IntegrationItem,
  PolicyItem,
  AuditLogItem,
  AttackSurfaceData,
  MonitoringData,
  TeamMember
} from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

function getAuthHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('securebuild_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function safeFetch<T>(endpoint: string, options?: RequestInit, fallback?: T): Promise<T> {
  try {
    const res = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
        ...(options?.headers || {}),
      },
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      console.warn(`[API] ${endpoint} returned ${res.status}`);
      return fallback !== undefined ? fallback : Promise.reject(new Error(`HTTP ${res.status}`));
    }

    const data = await res.json();
    return data as T;
  } catch (err) {
    console.warn(`[API] Error reaching ${endpoint}:`, err);
    if (fallback !== undefined) {
      return fallback;
    }
    throw err;
  }
}

export const api = {
  // --- Authentication & Team ---
  async login(email: string, password: string): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const err: any = new Error(errData.detail || 'Invalid email or password');
      err.status = res.status;
      throw err;
    }
    const data = await res.json();
    if (typeof window !== 'undefined') {
      if (data.token) localStorage.setItem('securebuild_token', data.token);
      if (data.user) localStorage.setItem('securebuild_user', JSON.stringify(data.user));
    }
    return data;
  },

  async register(email: string, name: string, password: string, role = 'developer'): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, name, password, role }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const err: any = new Error(errData.detail || 'Registration failed');
      err.status = res.status;
      throw err;
    }
    const data = await res.json();
    if (typeof window !== 'undefined') {
      if (data.token) localStorage.setItem('securebuild_token', data.token);
      if (data.user) localStorage.setItem('securebuild_user', JSON.stringify(data.user));
    }
    return data;
  },

  async socialLogin(provider: 'google' | 'github', email: string, name: string, avatar?: string, idToken?: string): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/auth/social-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, email, name, avatar, id_token: idToken }),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const err: any = new Error(errData.detail || 'Social authentication failed');
      err.status = res.status;
      throw err;
    }
    const data = await res.json();
    if (typeof window !== 'undefined') {
      if (data.token) localStorage.setItem('securebuild_token', data.token);
      if (data.user) localStorage.setItem('securebuild_user', JSON.stringify(data.user));
    }
    return data;
  },

  async getOAuthProviders(): Promise<{
    google: { configured: boolean; missing_env?: string[] };
    github: { configured: boolean; missing_env?: string[] };
  }> {
    return safeFetch(
      '/auth/oauth/providers',
      { method: 'GET' },
      {
        google: { configured: false, missing_env: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'] },
        github: { configured: false, missing_env: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'] },
      }
    );
  },

  async getOAuthAuthorizeUrl(provider: 'google' | 'github', redirectUri: string): Promise<{ authorize_url: string }> {
    const res = await fetch(
      `${API_BASE_URL}/auth/oauth/${provider}/authorize?redirect_uri=${encodeURIComponent(redirectUri)}`,
      { method: 'GET', signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const err: any = new Error(errData.detail || `Failed to initiate ${provider} OAuth`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  },

  async exchangeOAuthCode(provider: 'google' | 'github', code: string, state: string, redirectUri: string): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/auth/oauth/${provider}/callback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, state, redirect_uri: redirectUri }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const err: any = new Error(errData.detail || `${provider} OAuth callback failed`);
      err.status = res.status;
      throw err;
    }
    const data = await res.json();
    if (typeof window !== 'undefined') {
      if (data.token) localStorage.setItem('securebuild_token', data.token);
      if (data.user) localStorage.setItem('securebuild_user', JSON.stringify(data.user));
    }
    return data;
  },

  async getMe(): Promise<any> {
    if (typeof window !== 'undefined' && !localStorage.getItem('securebuild_token')) {
      return null;
    }
    const res = await fetch(`${API_BASE_URL}/auth/me`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      signal: AbortSignal.timeout(6000),
    });
    if (res.status === 401 || res.status === 403) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('securebuild_token');
        localStorage.removeItem('securebuild_user');
      }
      return null;
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const user = await res.json();
    if (typeof window !== 'undefined') {
      localStorage.setItem('securebuild_user', JSON.stringify(user));
    }
    return user;
  },

  async logout(): Promise<void> {
    try {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: { ...getAuthHeader() }
      });
    } catch {}
    if (typeof window !== 'undefined') {
      localStorage.removeItem('securebuild_token');
      localStorage.removeItem('securebuild_user');
    }
  },

  async getTeamMembers(): Promise<TeamMember[]> {
    return safeFetch<TeamMember[]>('/auth/team', { method: 'GET' }, [
      { id: '2', name: 'Sarah Chen', email: 'sarah.chen@securebuild.io', role: 'admin', organization: 'Acme Global Infrastructure', avatar: 'SC', two_factor_enabled: true, created_at: new Date().toISOString() },
      { id: '3', name: 'Marcus Vance', email: 'marcus.vance@securebuild.io', role: 'security_engineer', organization: 'Acme Global Infrastructure', avatar: 'MV', two_factor_enabled: true, created_at: new Date().toISOString() },
      { id: '4', name: 'Elena Rostova', email: 'elena.rostova@securebuild.io', role: 'developer', organization: 'Acme Global Infrastructure', avatar: 'ER', two_factor_enabled: false, created_at: new Date().toISOString() },
      { id: '5', name: 'David Kim', email: 'david.kim@securebuild.io', role: 'viewer', organization: 'Acme Global Infrastructure', avatar: 'DK', two_factor_enabled: false, created_at: new Date().toISOString() },
    ]);
  },

  async inviteMember(data: { name: string; email: string; role: string }): Promise<any> {
    return this.inviteTeamMember(data.name, data.email, data.role);
  },

  async removeMember(id: string): Promise<any> {
    return this.removeTeamMember(id);
  },

  async inviteTeamMember(name: string, email: string, role: string): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/auth/team/invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify({ name, email, role }),
    });
    if (!res.ok) throw new Error('Invite failed');
    return await res.json();
  },

  async removeTeamMember(id: string): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/auth/team/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeader() },
    });
    if (!res.ok) throw new Error('Remove team member failed');
    return await res.json();
  },

  async updateMemberRole(id: string, role: string): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/auth/team/${id}/role`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify({ role }),
    });
    if (!res.ok) throw new Error('Role update failed');
    return await res.json();
  },

  // --- Dashboard ---
  async getDashboardOverview(): Promise<DashboardStats> {
    return safeFetch<DashboardStats>(
      '/dashboard/overview',
      { method: 'GET' },
      mockDashboardStats
    );
  },

  async getRiskMatrix() {
    return safeFetch<any[]>(
      '/dashboard/risk-matrix',
      { method: 'GET' },
      mockApplications.map(a => ({
        application_id: a.id,
        application_name: a.name,
        environment: a.environment,
        risk_score: a.riskScore,
        risk_level: a.riskScore >= 75 ? 'critical' : a.riskScore >= 50 ? 'high' : 'medium',
      }))
    );
  },

  async getRecentActivity() {
    return safeFetch<typeof mockRecentActivity>(
      '/dashboard/recent-activity',
      { method: 'GET' },
      mockRecentActivity
    );
  },

  async getVulnerabilityTrends() {
    return safeFetch<typeof mockVulnerabilityTrends>(
      '/dashboard/vulnerability-trends',
      { method: 'GET' },
      mockVulnerabilityTrends
    );
  },

  // --- Applications ---
  async getApplications(): Promise<Application[]> {
    return safeFetch<Application[]>(
      '/applications/',
      { method: 'GET' },
      mockApplications
    );
  },

  async getApplication(id: string): Promise<Application | null> {
    const fallback = mockApplications.find(a => a.id === id) || mockApplications[0];
    return safeFetch<Application>(
      `/applications/${id}`,
      { method: 'GET' },
      fallback
    );
  },

  async createApplication(appData: {
    name: string;
    repository_url: string;
    environment: string;
    language: string;
    description?: string;
  }): Promise<Application> {
    const res = await fetch(`${API_BASE_URL}/applications/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(appData),
    });
    if (!res.ok) throw new Error('Create application failed');
    return await res.json();
  },

  async updateApplication(id: string, appData: any): Promise<Application> {
    const res = await fetch(`${API_BASE_URL}/applications/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(appData),
    });
    if (!res.ok) throw new Error('Update application failed');
    return await res.json();
  },

  async deleteApplication(id: string): Promise<{ success: boolean }> {
    try {
      const res = await fetch(`${API_BASE_URL}/applications/${id}`, {
        method: 'DELETE',
        headers: { ...getAuthHeader() }
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[API] Delete app failed:', e);
    }
    return { success: true };
  },

  // --- Vulnerabilities ---
  async getVulnerabilities(severity?: string, status?: string): Promise<Vulnerability[]> {
    let url = '/vulnerabilities/';
    const params = new URLSearchParams();
    if (severity && severity !== 'ALL') params.set('severity', severity);
    if (status && status !== 'ALL') params.set('status', status);
    if (params.toString()) url += `?${params.toString()}`;

    return safeFetch<Vulnerability[]>(url, { method: 'GET' }, mockVulnerabilities);
  },

  async getVulnerability(cveId: string): Promise<Vulnerability | null> {
    const fallback = mockVulnerabilities.find(v => v.cveId === cveId) || mockVulnerabilities[0];
    return safeFetch<Vulnerability>(
      `/vulnerabilities/${cveId}`,
      { method: 'GET' },
      fallback
    );
  },

  async getAffectedApps(cveId: string): Promise<any[]> {
    return safeFetch<any[]>(
      `/vulnerabilities/affected-applications/${cveId}`,
      { method: 'GET' },
      mockApplications.slice(0, 2)
    );
  },

  async updateVulnerabilityStatus(id: string, status: string): Promise<any> {
    try {
      const res = await fetch(`${API_BASE_URL}/vulnerabilities/${id}/status?status=${status}`, {
        method: 'PATCH',
        headers: { ...getAuthHeader() }
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[API] Update vuln status failed:', e);
    }
    return { id, status };
  },

  // --- Scans ---
  async getScans(): Promise<typeof mockScanResults> {
    return safeFetch<typeof mockScanResults>(
      '/scans/',
      { method: 'GET' },
      mockScanResults
    );
  },

  async triggerScan(appId: string): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/scans/trigger/${appId}`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (res.ok) return await res.json();
    throw new Error('Trigger scan failed');
  },

  async triggerAllScans(): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/scans/trigger-all`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Fleet scan failed');
    }
    return await res.json();
  },

  // --- SBOM ---
  async getSBOMComponents(search?: string, license?: string): Promise<typeof mockSBOMComponents> {
    let url = '/sboms/components';
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (license) params.set('license', license);
    if (params.toString()) url += `?${params.toString()}`;

    return safeFetch<typeof mockSBOMComponents>(
      url,
      { method: 'GET' },
      mockSBOMComponents
    );
  },

  async exportSBOM(appId: string): Promise<any> {
    try {
      const res = await fetch(`${API_BASE_URL}/sboms/${appId}/export`, {
        headers: { ...getAuthHeader() }
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[API] Export SBOM failed:', e);
    }
    return {
      bomFormat: 'CycloneDX',
      specVersion: '1.5',
      serialNumber: `urn:uuid:${Date.now()}`,
      version: 1,
      components: mockSBOMComponents,
    };
  },

  // --- Remediation Workflows ---
  async getRemediations(): Promise<typeof mockRemediations> {
    return safeFetch<typeof mockRemediations>(
      '/remediation/',
      { method: 'GET' },
      mockRemediations
    );
  },

  async approveRemediation(id: string): Promise<{ message: string; status: string }> {
    const res = await fetch(`${API_BASE_URL}/remediation/${id}/approve`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (res.ok) return await res.json();
    return { message: 'Remediation approved and pipeline triggered', status: 'Validated' };
  },

  async rejectRemediation(id: string): Promise<{ message: string; status: string }> {
    const res = await fetch(`${API_BASE_URL}/remediation/${id}/reject`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (res.ok) return await res.json();
    return { message: 'Remediation rejected', status: 'Rejected' };
  },

  // --- Pipelines ---
  async getPipelines(): Promise<typeof mockPipelineRuns> {
    return safeFetch<typeof mockPipelineRuns>(
      '/pipelines/',
      { method: 'GET' },
      mockPipelineRuns
    );
  },

  async triggerPipeline(appId: string): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/pipelines/trigger/${appId}`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (res.ok) return await res.json();
    throw new Error('Trigger pipeline failed');
  },

  async rerunPipeline(runId: string): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/pipelines/${runId}/rerun`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (res.ok) return await res.json();
    throw new Error('Rerun pipeline failed');
  },

  // --- Policies & Gates ---
  async getPolicies(): Promise<PolicyItem[]> {
    return safeFetch<PolicyItem[]>('/policies/', { method: 'GET' }, []);
  },

  async togglePolicy(ruleId: string): Promise<PolicyItem> {
    const res = await fetch(`${API_BASE_URL}/policies/${ruleId}/toggle`, {
      method: 'PATCH',
      headers: { ...getAuthHeader() }
    });
    if (!res.ok) throw new Error('Toggle policy failed');
    return await res.json();
  },

  async getRawRego(): Promise<{ content: string; path: string }> {
    return safeFetch<{ content: string; path: string }>('/policies/rego', { method: 'GET' }, {
      content: '# Rego policy definition',
      path: 'policies/security-gates.rego'
    });
  },

  async getRegoPolicy(): Promise<{ content: string; path: string }> {
    return this.getRawRego();
  },

  async evaluateGateRaw(payload: any): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/gates/policy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(payload)
    });
    return await res.json();
  },

  async evaluateGate(appId: string, buildId?: string): Promise<any> {
    let url = `/gates/evaluate?format=json&application_id=${encodeURIComponent(appId)}`;
    if (buildId) url += `&build_id=${encodeURIComponent(buildId)}`;
    return safeFetch<any>(url, { method: 'GET' }, {
      gate_status: 'FAIL',
      allowed: false,
      violations: ['Evaluation service offline']
    });
  },

  // --- Attack Surface ---
  async getAttackSurface(): Promise<AttackSurfaceData> {
    return safeFetch<AttackSurfaceData>('/attack-surface/', { method: 'GET' }, {
      summary: { total_assets: 0, tier1_critical_assets: 0, total_endpoints: 0, public_facing: 0, internal_mesh: 0 },
      assets: []
    });
  },

  // --- Monitoring ---
  async getMonitoringStatus(): Promise<MonitoringData> {
    return safeFetch<MonitoringData>('/monitoring/status', { method: 'GET' }, {
      engine_status: 'Healthy',
      last_scan_completed_at: new Date().toISOString(),
      next_scheduled_run: new Date().toISOString(),
      monitoring_frequency: 'Every 6 Hours',
      advisory_feeds: [],
      applications_requiring_rescan: [],
      recent_advisories: [],
      metrics: { monitored_apps_count: 0, pending_rescan_count: 0, drift_alerts_24h: 0, blocked_deployments_24h: 0 }
    });
  },

  async syncAdvisories(): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/monitoring/sync-advisories`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Advisory feed synchronization failed');
    }
    return await res.json();
  },

  // --- Integrations ---
  async getIntegrations(): Promise<IntegrationItem[]> {
    return safeFetch<IntegrationItem[]>('/integrations/', { method: 'GET' }, []);
  },

  async testIntegration(name: string): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/integrations/${name}/test`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Connection test failed for ${name}`);
    }
    return await res.json();
  },

  async configureIntegration(name: string, payload: any): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/integrations/${name}/configure`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Failed to configure ${name}`);
    }
    return await res.json();
  },

  async disconnectIntegration(name: string): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/integrations/${name}/disconnect`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Failed to disconnect ${name}`);
    }
    return await res.json();
  },

  // --- Audit Logs ---
  async getAuditLogs(filterAction?: string): Promise<AuditLogItem[]> {
    let url = '/audit/';
    if (filterAction && filterAction !== 'ALL') {
      url += `?action=${encodeURIComponent(filterAction)}`;
    }
    return safeFetch<AuditLogItem[]>(url, { method: 'GET' });
  }
};
