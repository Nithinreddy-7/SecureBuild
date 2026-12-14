import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  mockApplications,
  mockPipelineRuns,
  mockRecentActivity,
  mockRemediations,
  mockSBOMComponents,
  mockScanResults,
  mockVulnerabilities,
} from '@/lib/mock-data';
import type { Application, AuditLogItem, IntegrationItem, PolicyItem, Vulnerability } from '@/lib/types';

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  hashed_password: string;
  role: string;
  organization: string;
  avatar: string;
  two_factor_enabled: boolean;
  is_active: boolean;
  created_at: string;
  last_login_at?: string | null;
}

export interface StoredIntegration extends IntegrationItem {
  config?: Record<string, any>;
}

export interface SecureBuildState {
  users: StoredUser[];
  applications: Application[];
  vulnerabilities: Vulnerability[];
  scans: any[];
  remediations: any[];
  pipelines: any[];
  sbomComponents: any[];
  policies: PolicyItem[];
  integrations: StoredIntegration[];
  auditLogs: AuditLogItem[];
  recentActivity: any[];
}

const STORE_FILE = path.join(os.tmpdir(), 'securebuild-serverless-state.json');

const DEFAULT_POLICIES: PolicyItem[] = [
  {
    id: 'pol-1',
    rule_id: 'deny_critical_vulnerabilities',
    name: 'Zero-Tolerance Critical Vulnerabilities',
    description: 'Hard-blocks any CI/CD build or deployment containing one or more critical severity CVEs.',
    category: 'vulnerability',
    severity: 'critical',
    enforced: true,
    rego_rule: 'vulnerability_violation[msg] { input.vulnerabilities.critical > 0 }',
    parameters: { threshold: 0 },
    updated_at: new Date().toISOString(),
  },
  {
    id: 'pol-2',
    rule_id: 'deny_excessive_high_vulnerabilities',
    name: 'Maximum High Vulnerability Cap',
    description: 'Enforces a strict ceiling of no more than 5 high-severity vulnerabilities per service.',
    category: 'vulnerability',
    severity: 'high',
    enforced: true,
    rego_rule: 'vulnerability_violation[msg] { input.vulnerabilities.high > 5 }',
    parameters: { threshold: 5 },
    updated_at: new Date().toISOString(),
  },
  {
    id: 'pol-3',
    rule_id: 'deny_hardcoded_secrets',
    name: 'Gitleaks Secret Detection Guard',
    description: 'Admission controller rejects builds if API keys, tokens, or credentials are discovered in commits.',
    category: 'secret',
    severity: 'critical',
    enforced: true,
    rego_rule: 'secret_violation[msg] { count(input.secrets) > 0 }',
    parameters: { action: 'deny' },
    updated_at: new Date().toISOString(),
  },
  {
    id: 'pol-4',
    rule_id: 'deny_banned_licenses',
    name: 'Copyleft & Restricted License Enforcement',
    description: 'Blocks AGPL-3.0 in all environments and blocks GPL-3.0 from production deployments.',
    category: 'license',
    severity: 'high',
    enforced: true,
    rego_rule: "license_violation[msg] { 'AGPL-3.0' in input.licenses }",
    parameters: { banned_prod: ['GPL-3.0'], banned_all: ['AGPL-3.0'] },
    updated_at: new Date().toISOString(),
  },
  {
    id: 'pol-5',
    rule_id: 'require_cyclonedx_sbom',
    name: 'Mandatory CycloneDX SBOM Attestation',
    description: 'Requires every deployed artifact to include a cryptographically verifiable CycloneDX 1.5 SBOM.',
    category: 'sbom',
    severity: 'medium',
    enforced: true,
    rego_rule: 'sbom_violation[msg] { not input.sbom.present }',
    parameters: { format: 'CycloneDX-1.5' },
    updated_at: new Date().toISOString(),
  },
];

const DEFAULT_INTEGRATIONS: StoredIntegration[] = [
  { id: 'int-github', name: 'github', title: 'GitHub', category: 'source_control', description: 'Bi-directional repository sync, branch monitoring, and PR security check annotations.', status: 'not_configured', requires_credentials: true, config: {} },
  { id: 'int-gitlab', name: 'gitlab', title: 'GitLab CI/CD', category: 'ci_cd', description: 'Native pipeline runner hooks, .gitlab-ci.yml gate evaluation, and MR widgets.', status: 'not_configured', requires_credentials: true, config: {} },
  { id: 'int-jenkins', name: 'jenkins', title: 'Jenkins', category: 'ci_cd', description: 'Jenkins Pipeline & Shared Library integration with automated admission gates.', status: 'not_configured', requires_credentials: true, config: {} },
  { id: 'int-docker', name: 'docker', title: 'Docker Engine & Registry', category: 'container', description: 'Container image inspection, registry artifact ingestion, and runtime scanning.', status: 'not_configured', cli_installed: false, requires_credentials: true, config: {} },
  { id: 'int-trivy', name: 'trivy', title: 'Aqua Trivy', category: 'scanner', description: 'Container image vulnerability, OS package, and misconfiguration scanner.', status: 'not_configured', cli_installed: false, config: {} },
  { id: 'int-grype', name: 'grype', title: 'Anchore Grype', category: 'scanner', description: 'Vulnerability scanner for container images and filesystems paired with Syft.', status: 'not_configured', cli_installed: false, config: {} },
  { id: 'int-syft', name: 'syft', title: 'Anchore Syft', category: 'scanner', description: 'CLI tool for generating CycloneDX and SPDX SBOMs from images and source trees.', status: 'not_configured', cli_installed: false, config: {} },
  { id: 'int-semgrep', name: 'semgrep', title: 'Semgrep SAST', category: 'scanner', description: 'Fast static analysis engine detecting security anti-patterns across codebases.', status: 'not_configured', cli_installed: false, config: {} },
  { id: 'int-gitleaks', name: 'gitleaks', title: 'Gitleaks', category: 'scanner', description: 'Git repository secrets and credential scanner preventing leaks.', status: 'not_configured', cli_installed: false, config: {} },
  { id: 'int-opa', name: 'opa', title: 'Open Policy Agent', category: 'policy', description: 'Policy-as-code engine enforcing Rego security gates on CI/CD pipelines.', status: 'connected', cli_installed: false, config: { mode: 'embedded-evaluator' } },
  { id: 'int-osv', name: 'osv', title: 'Google OSV.dev', category: 'intelligence', description: 'Live open-source vulnerability advisory database queried over HTTPS.', status: 'connected', config: { endpoint: 'https://api.osv.dev/v1/query' } },
  { id: 'int-nvd', name: 'nvd', title: 'NIST NVD 2.0', category: 'intelligence', description: 'National Vulnerability Database CVSS and CWE advisory enrichment.', status: 'not_configured', requires_credentials: true, config: {} },
];

export const REGO_POLICY_FALLBACK = `package securebuild.gates

default allow = false

vulnerability_violation[msg] {
  input.vulnerabilities.critical > 0
  msg := sprintf("CRITICAL: %d critical vulnerabilities found (threshold: 0)", [input.vulnerabilities.critical])
}

vulnerability_violation[msg] {
  input.vulnerabilities.high > 5
  msg := sprintf("HIGH: %d high vulnerabilities exceed threshold of 5", [input.vulnerabilities.high])
}

secret_violation[msg] {
  count(input.secrets) > 0
  msg := sprintf("SECRETS: %d hardcoded secrets detected", [count(input.secrets)])
}

license_violation[msg] {
  input.licenses[_] == "AGPL-3.0"
  msg := "LICENSE: AGPL-3.0 dependency detected"
}

allow {
  count(vulnerability_violation) == 0
  count(secret_violation) == 0
  count(license_violation) == 0
}
`;

function createInitialState(): SecureBuildState {
  return {
    users: [],
    applications: structuredClone(mockApplications),
    vulnerabilities: structuredClone(mockVulnerabilities),
    scans: structuredClone(mockScanResults),
    remediations: structuredClone(mockRemediations),
    pipelines: structuredClone(mockPipelineRuns),
    sbomComponents: structuredClone(mockSBOMComponents),
    policies: structuredClone(DEFAULT_POLICIES),
    integrations: structuredClone(DEFAULT_INTEGRATIONS),
    auditLogs: [
      {
        id: 'aud-init-1',
        actor_email: 'system@securebuild.io',
        actor_name: 'System Daemon',
        action: 'PLATFORM_INITIALIZED',
        resource_type: 'system',
        resource_id: 'nextjs-api-runtime',
        details: { runtime: process.env.VERCEL ? 'vercel' : 'local-next' },
        ip_address: '127.0.0.1',
        status: 'SUCCESS',
        created_at: new Date().toISOString(),
      },
    ],
    recentActivity: structuredClone(mockRecentActivity),
  };
}

export function getStore(): SecureBuildState {
  const g = globalThis as any;
  if (g.__securebuildState) {
    return g.__securebuildState as SecureBuildState;
  }
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.applications)) {
        g.__securebuildState = parsed as SecureBuildState;
        return g.__securebuildState;
      }
    }
  } catch {
    // Re-initialize clean state if /tmp snapshot cannot be read
  }
  const initial = createInitialState();
  g.__securebuildState = initial;
  persistStore(initial);
  return initial;
}

export function persistStore(state: SecureBuildState): void {
  (globalThis as any).__securebuildState = state;
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(state), 'utf8');
  } catch {
    // Non-fatal in read-only edge cases; in-memory state remains active for this container
  }
}

export function getUserById(id: string): StoredUser | undefined {
  return getStore().users.find((u) => u.id === id);
}

export function getUserByEmail(email: string): StoredUser | undefined {
  const norm = email.trim().toLowerCase();
  return getStore().users.find((u) => u.email === norm);
}

export function recordAuditLog(params: {
  action: string;
  resource_type: string;
  actor_email: string;
  actor_name?: string;
  resource_id?: string | null;
  details?: Record<string, any>;
  ip_address?: string;
  status?: 'SUCCESS' | 'FAILED' | 'BLOCKED';
}): void {
  const state = getStore();
  state.auditLogs.unshift({
    id: crypto.randomUUID(),
    actor_email: params.actor_email,
    actor_name: params.actor_name || 'User',
    action: params.action,
    resource_type: params.resource_type,
    resource_id: params.resource_id || null,
    details: params.details || {},
    ip_address: params.ip_address || '127.0.0.1',
    status: params.status || 'SUCCESS',
    created_at: new Date().toISOString(),
  });
  if (state.auditLogs.length > 250) {
    state.auditLogs.length = 250;
  }
  persistStore(state);
}
