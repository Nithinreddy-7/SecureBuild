import { Application, Vulnerability } from './types';

export const mockApplications: Application[] = [
  { 
    id: 'app-1', 
    name: 'payment-gateway', 
    environment: 'Prod', 
    language: 'Java', 
    riskScore: 92, 
    lastScanDate: '2026-09-27T10:00:00Z', 
    cloudProvider: 'AWS',
    compliance: ['SOC 2', 'PCI-DSS', 'ISO 27001'],
    vulnCount: { critical: 3, high: 5, medium: 12, low: 4 } 
  },
  { 
    id: 'app-2', 
    name: 'user-auth-service', 
    environment: 'Prod', 
    language: 'Go', 
    riskScore: 45, 
    lastScanDate: '2026-09-26T14:30:00Z', 
    cloudProvider: 'AWS',
    compliance: ['SOC 2', 'ISO 27001'],
    vulnCount: { critical: 0, high: 2, medium: 8, low: 10 } 
  },
  { 
    id: 'app-3', 
    name: 'frontend-dashboard', 
    environment: 'Staging', 
    language: 'TypeScript', 
    riskScore: 68, 
    lastScanDate: '2026-09-27T08:15:00Z', 
    cloudProvider: 'GCP',
    compliance: ['SOC 2'],
    vulnCount: { critical: 1, high: 4, medium: 15, low: 22 } 
  },
  { 
    id: 'app-4', 
    name: 'inventory-api', 
    environment: 'Dev', 
    language: 'Python', 
    riskScore: 85, 
    lastScanDate: '2026-09-25T09:45:00Z', 
    cloudProvider: 'Azure',
    compliance: ['FedRAMP', 'ISO 27001'],
    vulnCount: { critical: 2, high: 7, medium: 5, low: 2 } 
  },
  { 
    id: 'app-5', 
    name: 'reporting-worker', 
    environment: 'Prod', 
    language: 'Node.js', 
    riskScore: 25, 
    lastScanDate: '2026-09-27T11:20:00Z', 
    cloudProvider: 'GCP',
    compliance: ['SOC 2', 'ISO 27001'],
    vulnCount: { critical: 0, high: 0, medium: 3, low: 8 } 
  },
];

export const mockVulnerabilities: Vulnerability[] = [
  { 
    id: 'vuln-1', 
    cveId: 'CVE-2024-1597', 
    title: 'SQL Injection in postgresql-client', 
    severity: 'Critical', 
    cvss: 9.8, 
    epss: 0.942, 
    epssPercentile: 99.4,
    cisaKev: true,
    component: 'postgresql-client',
    currentVersion: '14.0',
    recommendedVersion: '14.5',
    affectedAppsCount: 2, 
    status: 'New', 
    publishedDate: '2026-09-20T00:00:00Z' 
  },
  { 
    id: 'vuln-2', 
    cveId: 'CVE-2024-2201', 
    title: 'RCE in log4j-core via JNDI Message Lookup', 
    severity: 'Critical', 
    cvss: 10.0, 
    epss: 0.976,
    epssPercentile: 99.9,
    cisaKev: true,
    component: 'log4j-core',
    currentVersion: '2.14.1',
    recommendedVersion: '2.17.1',
    affectedAppsCount: 3, 
    status: 'In Progress', 
    publishedDate: '2026-09-15T00:00:00Z' 
  },
  { 
    id: 'vuln-3', 
    cveId: 'CVE-2025-0199', 
    title: 'Cross-Site Scripting (XSS) in react-dom hydration', 
    severity: 'High', 
    cvss: 7.5, 
    epss: 0.428,
    epssPercentile: 82.5,
    cisaKev: false,
    component: 'react-dom',
    currentVersion: '18.2.0',
    recommendedVersion: '18.3.1',
    affectedAppsCount: 3, 
    status: 'New', 
    publishedDate: '2026-09-22T00:00:00Z' 
  },
  { 
    id: 'vuln-4', 
    cveId: 'CVE-2026-1045', 
    title: 'Denial of Service via qs parameter parsing in express', 
    severity: 'High', 
    cvss: 7.2, 
    epss: 0.284,
    epssPercentile: 74.1,
    cisaKev: false,
    component: 'express',
    currentVersion: '4.17.1',
    recommendedVersion: '4.19.2',
    affectedAppsCount: 4, 
    status: 'Resolved', 
    publishedDate: '2026-08-30T00:00:00Z' 
  },
  { 
    id: 'vuln-5', 
    cveId: 'CVE-2026-3022', 
    title: 'Key Confusion Algorithm Bypass in jsonwebtoken', 
    severity: 'Medium', 
    cvss: 5.4, 
    epss: 0.118,
    epssPercentile: 58.2,
    cisaKev: false,
    component: 'jsonwebtoken',
    currentVersion: '8.5.1',
    recommendedVersion: '9.0.2',
    affectedAppsCount: 2, 
    status: 'New', 
    publishedDate: '2026-09-25T00:00:00Z' 
  },
];

export const mockDashboardStats = {
  totalApps: 142,
  activeVulnerabilities: 894,
  criticalVulnerabilities: 24,
  openRemediations: 56,
  overallRiskScore: 78,
  cisaKevActive: 6,
  highEpssCount: 14,
};

export const mockScanResults = [
  { id: 'scan-1', app: 'payment-gateway', type: 'Dependency', status: 'Failed', findings: { critical: 1, high: 2 }, date: '2026-09-27T10:00:00Z' },
  { id: 'scan-2', app: 'payment-gateway', type: 'SAST', status: 'Passed', findings: { critical: 0, high: 0 }, date: '2026-09-27T10:05:00Z' },
  { id: 'scan-3', app: 'user-auth-service', type: 'Container', status: 'Passed', findings: { critical: 0, high: 1 }, date: '2026-09-26T14:30:00Z' },
  { id: 'scan-4', app: 'frontend-dashboard', type: 'Dependency', status: 'Warning', findings: { critical: 0, high: 4 }, date: '2026-09-27T08:15:00Z' },
  { id: 'scan-5', app: 'inventory-api', type: 'Secret', status: 'Failed', findings: { critical: 2, high: 0 }, date: '2026-09-25T09:45:00Z' },
];

export const mockRemediations = [
  { 
    id: 'rem-1', 
    cve: 'CVE-2024-1597', 
    app: 'payment-gateway', 
    appEnv: 'Prod', 
    componentName: 'postgresql-client',
    currentVersion: '14.0', 
    recommendedVersion: '14.5', 
    status: 'Pending',
    manifestFile: 'requirements.txt',
    breakingRiskScore: 4, // 4% risk = 96% safe
    diffSnippet: `- postgresql-client==14.0\n+ postgresql-client==14.5`,
    aiExplanation: 'Bumped postgresql-client from 14.0 to 14.5. Upstream changelog confirms no breaking API changes in libpq query interface while neutralizing SQL parameter injection vector.'
  },
  { 
    id: 'rem-2', 
    cve: 'CVE-2024-2201', 
    app: 'inventory-api', 
    appEnv: 'Dev', 
    componentName: 'log4j-core',
    currentVersion: '2.14.1', 
    recommendedVersion: '2.17.1', 
    status: 'In Progress',
    manifestFile: 'pom.xml',
    breakingRiskScore: 2,
    diffSnippet: `- <version>2.14.1</version>\n+ <version>2.17.1</version>`,
    aiExplanation: 'Disables JNDI lookups by default. Validated by AST parser: 0 compiler errors across 48 integration tests.'
  },
  { 
    id: 'rem-3', 
    cve: 'CVE-2025-0199', 
    app: 'frontend-dashboard', 
    appEnv: 'Staging', 
    componentName: 'react-dom',
    currentVersion: '18.2.0', 
    recommendedVersion: '18.3.1', 
    status: 'Testing',
    manifestFile: 'package.json',
    breakingRiskScore: 1,
    diffSnippet: `- "react-dom": "18.2.0",\n+ "react-dom": "18.3.1",`,
    aiExplanation: 'SemVer patch release resolving XSS injection in dangerouslySetInnerHTML parser.'
  },
  { 
    id: 'rem-4', 
    cve: 'CVE-2026-1045', 
    app: 'user-auth-service', 
    appEnv: 'Prod', 
    componentName: 'express',
    currentVersion: '4.17.1', 
    recommendedVersion: '4.19.2', 
    status: 'Deployed',
    manifestFile: 'package.json',
    breakingRiskScore: 3,
    diffSnippet: `- "express": "4.17.1",\n+ "express": "4.19.2",`,
    aiExplanation: 'Patched denial-of-service in query string parsing module. CI automated test suite passed 100%.'
  },
  { 
    id: 'rem-5', 
    cve: 'CVE-2026-3022', 
    app: 'reporting-worker', 
    appEnv: 'Prod', 
    componentName: 'jsonwebtoken',
    currentVersion: '8.5.1', 
    recommendedVersion: '9.0.2', 
    status: 'Validated',
    manifestFile: 'package.json',
    breakingRiskScore: 8,
    diffSnippet: `- "jsonwebtoken": "8.5.1",\n+ "jsonwebtoken": "9.0.2",`,
    aiExplanation: 'Upgraded to v9.0.2 to disallow insecure None algorithms. Migrated verify callback signature.'
  },
];

export const mockPipelineRuns = [
  { id: 'pl-1', app: 'payment-gateway', type: 'GitLab', trigger: 'Push (main)', status: 'Failed', duration: '4m 12s', stages: ['checkout', 'scan', 'build', 'test'] },
  { id: 'pl-2', app: 'user-auth-service', type: 'Jenkins', trigger: 'Manual', status: 'Success', duration: '6m 30s', stages: ['checkout', 'scan', 'build', 'test', 'deploy'] },
  { id: 'pl-3', app: 'frontend-dashboard', type: 'GitLab', trigger: 'Push (develop)', status: 'Running', duration: '2m 10s', stages: ['checkout', 'scan', 'build'] },
  { id: 'pl-4', app: 'inventory-api', type: 'Jenkins', trigger: 'Schedule', status: 'Success', duration: '5m 45s', stages: ['checkout', 'scan', 'build', 'test', 'deploy'] },
];

export const mockSBOMComponents = [
  { id: 'comp-1', name: 'react', version: '18.2.0', type: 'Library', license: 'MIT', vulnCount: 0 },
  { id: 'comp-2', name: 'express', version: '4.17.1', type: 'Framework', license: 'MIT', vulnCount: 2 },
  { id: 'comp-3', name: 'lodash', version: '4.17.21', type: 'Library', license: 'MIT', vulnCount: 1 },
  { id: 'comp-4', name: 'postgresql', version: '14.0', type: 'Service', license: 'PostgreSQL', vulnCount: 3 },
  { id: 'comp-5', name: 'ubuntu', version: '22.04', type: 'OS', license: 'GPL', vulnCount: 8 },
  { id: 'comp-6', name: 'axios', version: '0.21.1', type: 'Library', license: 'MIT', vulnCount: 1 },
  { id: 'comp-7', name: 'jsonwebtoken', version: '8.5.1', type: 'Library', license: 'MIT', vulnCount: 1 },
  { id: 'comp-8', name: 'typescript', version: '5.0.2', type: 'Tool', license: 'Apache-2.0', vulnCount: 0 },
];

export const mockRecentActivity = [
  { 
    id: 'act-1', 
    type: 'vuln', 
    description: 'Critical vulnerability CVE-2024-1597 detected in payment-gateway', 
    date: '2026-09-27T09:45:00Z', 
    severity: 'Critical',
    cveId: 'CVE-2024-1597',
    component: 'postgresql-client',
    currentVersion: '14.0',
    recommendedVersion: '14.5',
    epss: 0.942,
    cisaKev: true
  },
  { 
    id: 'act-2', 
    type: 'scan', 
    description: 'Scan completed for user-auth-service - 0 critical findings', 
    date: '2026-09-27T09:30:00Z', 
    severity: 'Info',
    epss: null
  },
  { 
    id: 'act-3', 
    type: 'remediation', 
    description: 'Remediation deployed for CVE-2026-1045 in express', 
    date: '2026-09-27T08:15:00Z', 
    severity: 'Low',
    cveId: 'CVE-2026-1045',
    component: 'express',
    currentVersion: '4.17.1',
    recommendedVersion: '4.19.2',
    epss: 0.284
  },
  { 
    id: 'act-4', 
    type: 'deploy', 
    description: 'payment-gateway deployed to Prod [Security Gate Passed]', 
    date: '2026-09-26T18:00:00Z', 
    severity: 'Info',
    epss: null
  },
  { 
    id: 'act-5', 
    type: 'vuln', 
    description: 'High vulnerability CVE-2025-0199 detected in frontend-dashboard', 
    date: '2026-09-26T14:20:00Z', 
    severity: 'High',
    cveId: 'CVE-2025-0199',
    component: 'react-dom',
    currentVersion: '18.2.0',
    recommendedVersion: '18.3.1',
    epss: 0.428
  },
];

export const mockVulnerabilityTrends = Array.from({ length: 30 }).map((_, i) => {
  const d = new Date(2026, 7, 28);
  d.setDate(d.getDate() + i);
  return {
    date: d.toISOString().split('T')[0],
    critical: Math.max(0, 15 + Math.floor(Math.random() * 10) - Math.floor(i / 2)),
    high: Math.max(0, 45 + Math.floor(Math.random() * 20) - Math.floor(i / 1.5)),
    medium: 120 + Math.floor(Math.random() * 30),
    low: 200 + Math.floor(Math.random() * 40)
  };
});

// Blast Radius & Dependency Cascade Mock Data
export const mockBlastRadiusData = {
  vulnerablePackages: [
    {
      id: 'pkg-log4j',
      name: 'log4j-core',
      version: '2.14.1',
      cveId: 'CVE-2024-2201',
      severity: 'Critical',
      cvss: 10.0,
      epss: '97.6%',
      cisaKev: true,
      affectedMicroservices: ['payment-gateway', 'inventory-api', 'mobile-api'],
      ingressPoints: ['/api/v1/checkout', '/api/v1/inventory/query', '/api/v1/mobile/telemetry'],
      datastores: ['PostgreSQL Core Cluster', 'Cassandra Event Store'],
      blastScore: 94
    },
    {
      id: 'pkg-postgres',
      name: 'postgresql-client',
      version: '14.0',
      cveId: 'CVE-2024-1597',
      severity: 'Critical',
      cvss: 9.8,
      epss: '94.2%',
      cisaKev: true,
      affectedMicroservices: ['payment-gateway', 'reporting-worker'],
      ingressPoints: ['/api/v1/checkout/capture', '/internal/worker/batch'],
      datastores: ['PostgreSQL Core Cluster'],
      blastScore: 88
    },
    {
      id: 'pkg-express',
      name: 'express',
      version: '4.17.1',
      cveId: 'CVE-2026-1045',
      severity: 'High',
      cvss: 7.2,
      epss: '28.4%',
      cisaKev: false,
      affectedMicroservices: ['user-auth-service', 'frontend-dashboard'],
      ingressPoints: ['/api/v1/auth/login', '/dashboard/session'],
      datastores: ['Redis Session Cache'],
      blastScore: 62
    }
  ]
};
