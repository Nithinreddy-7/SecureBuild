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

function isLocalHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

export function getApiBaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  const isBrowser = typeof window !== 'undefined';
  const isLocalBrowser = isBrowser ? isLocalHostname(window.location.hostname) : true;

  if (raw) {
    // Support relative paths (e.g. "/api/v1") for same-origin Vercel deployments
    if (raw.startsWith('/')) {
      return raw;
    }
    try {
      const parsed = new URL(raw);
      // Never try to call a visitor's localhost from a public deployment (e.g. *.vercel.app)
      if (!isLocalBrowser && isLocalHostname(parsed.hostname)) {
        return '/api/v1';
      }
      // Normalize bare origin (e.g. "https://api.example.com" -> "https://api.example.com/api/v1")
      if (!parsed.pathname || parsed.pathname === '/') {
        return `${parsed.origin}/api/v1`;
      }
      return raw;
    } catch {
      return raw;
    }
  }

  if (isBrowser && !isLocalBrowser) {
    return '/api/v1';
  }
  return 'http://localhost:8000/api/v1';
}

function buildUnreachableApiMessage(baseUrl: string): string {
  const isBrowser = typeof window !== 'undefined';
  const isLocalBrowser = isBrowser ? isLocalHostname(window.location.hostname) : true;
  if (!isLocalBrowser) {
    return (
      `Unable to reach the SecureBuild API at "${baseUrl}". ` +
      `On Vercel, set Project Root Directory to "." (repo root) so vercel.json deploys the FastAPI backend alongside Next.js, ` +
      `or set NEXT_PUBLIC_API_URL to your deployed FastAPI backend URL.`
    );
  }
  return `Unable to reach the backend API at "${baseUrl}". Ensure the FastAPI server is running on port 8000.`;
}

function getAuthHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('securebuild_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function fetchAuthJson(path: string, options: RequestInit, fallbackError: string, timeoutMs = 12000): Promise<any> {
  const baseUrl = getApiBaseUrl();
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...options,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err: any) {
    const wrapped: any = new Error(buildUnreachableApiMessage(baseUrl));
    wrapped.cause = err;
    wrapped.isNetworkError = true;
    throw wrapped;
  }

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!res.ok) {
    if (!isJson && res.status === 404) {
      const wrapped: any = new Error(buildUnreachableApiMessage(baseUrl));
      wrapped.status = 404;
      wrapped.isNetworkError = true;
      throw wrapped;
    }
    const errData = isJson ? await res.json().catch(() => ({})) : {};
    const err: any = new Error(errData.detail || fallbackError);
    err.status = res.status;
    throw err;
  }

  if (!isJson) {
    const wrapped: any = new Error(buildUnreachableApiMessage(baseUrl));
    wrapped.isNetworkError = true;
    throw wrapped;
  }

  return await res.json();
}

async function safeFetch<T>(endpoint: string, options?: RequestInit, fallback?: T): Promise<T> {
  const baseUrl = getApiBaseUrl();
  try {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
        ...(options?.headers || {}),
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      console.warn(`[API] ${endpoint} returned ${res.status}`);
      return fallback !== undefined ? fallback : Promise.reject(new Error(`HTTP ${res.status}`));
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return fallback !== undefined ? fallback : Promise.reject(new Error('Unexpected non-JSON response'));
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
    const data = await fetchAuthJson(
      '/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      },
      'Invalid email or password'
    );
    if (typeof window !== 'undefined') {
      if (data.token) localStorage.setItem('securebuild_token', data.token);
      if (data.user) localStorage.setItem('securebuild_user', JSON.stringify(data.user));
    }
    return data;
  },

  async register(email: string, name: string, password: string, role = 'developer'): Promise<any> {
    const data = await fetchAuthJson(
      '/auth/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, password, role }),
      },
      'Registration failed'
    );
    if (typeof window !== 'undefined') {
      if (data.token) localStorage.setItem('securebuild_token', data.token);
      if (data.user) localStorage.setItem('securebuild_user', JSON.stringify(data.user));
    }
    return data;
  },

  async socialLogin(provider: 'google' | 'github', email: string, name: string, avatar?: string, idToken?: string): Promise<any> {
    const data = await fetchAuthJson(
      '/auth/social-login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, email, name, avatar, id_token: idToken }),
      },
      'Social authentication failed'
    );
    if (typeof window !== 'undefined') {
      if (data.token) localStorage.setItem('securebuild_token', data.token);
      if (data.user) localStorage.setItem('securebuild_user', JSON.stringify(data.user));
    }
    return data;
  },

  async getOAuthProviders(): Promise<{
    google: { configured: boolean; missing_env?: string[] };
    github: { configured: boolean; missing_env?: string[] };
    reachable: boolean;
    errorMessage?: string;
  }> {
    const baseUrl = getApiBaseUrl();
    const fallback = {
      google: { configured: false, missing_env: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'] },
      github: { configured: false, missing_env: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'] },
      reachable: false,
      errorMessage: buildUnreachableApiMessage(baseUrl),
    };
    try {
      const res = await fetch(`${baseUrl}/auth/oauth/providers`, {
        method: 'GET',
        signal: AbortSignal.timeout(12000),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        return fallback;
      }
      const data = await res.json();
      return {
        google: data.google || fallback.google,
        github: data.github || fallback.github,
        reachable: true,
      };
    } catch {
      return fallback;
    }
  },

  async getOAuthAuthorizeUrl(provider: 'google' | 'github', redirectUri: string): Promise<{ authorize_url: string }> {
    return fetchAuthJson(
      `/auth/oauth/${provider}/authorize?redirect_uri=${encodeURIComponent(redirectUri)}`,
      { method: 'GET' },
      `Failed to initiate ${provider} OAuth`
    );
  },

  async exchangeOAuthCode(provider: 'google' | 'github', code: string, state: string, redirectUri: string): Promise<any> {
    const data = await fetchAuthJson(
      `/auth/oauth/${provider}/callback`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, state, redirect_uri: redirectUri }),
      },
      `${provider} OAuth callback failed`
    );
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
    const res = await fetch(`${getApiBaseUrl()}/auth/me`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      signal: AbortSignal.timeout(12000),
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
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('Backend API unavailable');
    }
    const user = await res.json();
    if (typeof window !== 'undefined') {
      localStorage.setItem('securebuild_user', JSON.stringify(user));
    }
    return user;
  },

  async logout(): Promise<void> {
    try {
      await fetch(`${getApiBaseUrl()}/auth/logout`, {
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
    const res = await fetch(`${getApiBaseUrl()}/auth/team/invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify({ name, email, role }),
    });
    if (!res.ok) throw new Error('Invite failed');
    return await res.json();
  },

  async removeTeamMember(id: string): Promise<any> {
    const res = await fetch(`${getApiBaseUrl()}/auth/team/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeader() },
    });
    if (!res.ok) throw new Error('Remove team member failed');
    return await res.json();
  },

  async updateMemberRole(id: string, role: string): Promise<any> {
    const res = await fetch(`${getApiBaseUrl()}/auth/team/${id}/role`, {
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
    const res = await fetch(`${getApiBaseUrl()}/applications/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(appData),
    });
    if (!res.ok) throw new Error('Create application failed');
    return await res.json();
  },

  async updateApplication(id: string, appData: any): Promise<Application> {
    const res = await fetch(`${getApiBaseUrl()}/applications/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(appData),
    });
    if (!res.ok) throw new Error('Update application failed');
    return await res.json();
  },

  async deleteApplication(id: string): Promise<{ success: boolean }> {
    try {
      const res = await fetch(`${getApiBaseUrl()}/applications/${id}`, {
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
      const res = await fetch(`${getApiBaseUrl()}/vulnerabilities/${id}/status?status=${status}`, {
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
    const res = await fetch(`${getApiBaseUrl()}/scans/trigger/${appId}`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (res.ok) return await res.json();
    throw new Error('Trigger scan failed');
  },

  async triggerAllScans(): Promise<any> {
    const res = await fetch(`${getApiBaseUrl()}/scans/trigger-all`, {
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
      const res = await fetch(`${getApiBaseUrl()}/sboms/${appId}/export`, {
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
    const res = await fetch(`${getApiBaseUrl()}/remediation/${id}/approve`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (res.ok) return await res.json();
    return { message: 'Remediation approved and pipeline triggered', status: 'Validated' };
  },

  async rejectRemediation(id: string): Promise<{ message: string; status: string }> {
    const res = await fetch(`${getApiBaseUrl()}/remediation/${id}/reject`, {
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
    const res = await fetch(`${getApiBaseUrl()}/pipelines/trigger/${appId}`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    });
    if (res.ok) return await res.json();
    throw new Error('Trigger pipeline failed');
  },

  async rerunPipeline(runId: string): Promise<any> {
    const res = await fetch(`${getApiBaseUrl()}/pipelines/${runId}/rerun`, {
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
    const res = await fetch(`${getApiBaseUrl()}/policies/${ruleId}/toggle`, {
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
    const res = await fetch(`${getApiBaseUrl()}/gates/policy`, {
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
    const res = await fetch(`${getApiBaseUrl()}/monitoring/sync-advisories`, {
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
    const res = await fetch(`${getApiBaseUrl()}/integrations/${name}/test`, {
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
    const res = await fetch(`${getApiBaseUrl()}/integrations/${name}/configure`, {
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
    const res = await fetch(`${getApiBaseUrl()}/integrations/${name}/disconnect`, {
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
