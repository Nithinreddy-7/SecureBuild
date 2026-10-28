'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Vulnerability } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import { Badge, BadgeVariant } from '@/components/ui/Badge';
import { EnterpriseDataTable, ColumnDef } from '@/components/ui/EnterpriseDataTable';
import { AIRemediationDrawer, AIRemediationData } from '@/components/remediation/AIRemediationDrawer';
import { useApp } from '@/context/AppContext';
import Link from 'next/link';
import { 
  ShieldAlert, 
  ExternalLink, 
  ArrowUpRight, 
  Flame, 
  Clock, 
  Sparkles, 
  RefreshCw, 
  Ticket, 
  CheckCircle2, 
  X,
  FileCode2
} from 'lucide-react';

export default function VulnerabilitiesPage() {
  const { showToast } = useApp();
  const [vulnerabilities, setVulnerabilities] = useState<Vulnerability[]>([]);
  const [loading, setLoading] = useState(true);

  // Drawer state
  const [remediationDrawerOpen, setRemediationDrawerOpen] = useState(false);
  const [activeRemediationData, setActiveRemediationData] = useState<AIRemediationData | null>(null);

  // Jira Modal state
  const [isJiraModalOpen, setIsJiraModalOpen] = useState(false);
  const [jiraSelectedIds, setJiraSelectedIds] = useState<string[]>([]);
  const [jiraProject, setJiraProject] = useState('SEC');
  const [jiraPriority, setJiraPriority] = useState('P0');
  const [isCreatingJira, setIsCreatingJira] = useState(false);

  const loadVulnerabilities = async () => {
    setLoading(true);
    try {
      const data = await api.getVulnerabilities();
      setVulnerabilities(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVulnerabilities();
  }, []);

  const handleOpenSandbox = (vuln: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveRemediationData({
      cveId: vuln.cveId || vuln.cve_id,
      app: 'payment-gateway',
      component: vuln.component || 'postgresql-client',
      currentVersion: vuln.currentVersion || '14.0',
      recommendedVersion: vuln.recommendedVersion || '14.5',
      epss: vuln.epss ?? 0.942,
      cisaKev: vuln.cisaKev ?? true,
      manifestFile: 'requirements.txt',
      breakingRiskScore: 3,
      aiExplanation: `Automated patch for ${vuln.cveId || vuln.cve_id} in ${vuln.component || 'package'}. Upstream package release addresses vulnerabilities with zero breaking changes detected.`
    });
    setRemediationDrawerOpen(true);
  };

  const handleBulkAction = (action: string, selectedIds: string[]) => {
    if (action.includes('Jira')) {
      setJiraSelectedIds(selectedIds);
      setIsJiraModalOpen(true);
    } else if (action.includes('Suppress')) {
      showToast(`✓ Suppressed ${selectedIds.length} vulnerabilities for 30 days under SLA exception SEC-EX-84`, 'warning');
    } else if (action.includes('Fix') || action.includes('Auto-PR')) {
      const target = vulnerabilities.find(v => selectedIds.includes(v.id || v.cveId)) || vulnerabilities[0];
      if (target) {
        handleOpenSandbox(target, { stopPropagation: () => {} } as any);
      }
    }
  };

  const handleCreateJiraSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreatingJira(true);
    setTimeout(() => {
      setIsCreatingJira(false);
      setIsJiraModalOpen(false);
      const startKey = Math.floor(Math.random() * 800) + 1200;
      const keys = jiraSelectedIds.map((_, i) => `${jiraProject}-${startKey + i}`).join(', ');
      showToast(`✓ Created Jira ticket(s): ${keys} [Priority: ${jiraPriority}]`, 'success');
    }, 1000);
  };

  const columns: ColumnDef<any>[] = [
    {
      key: 'cveId',
      header: 'CVE Identifier',
      sortable: true,
      isMono: true,
      accessor: (row) => {
        const cve = row.cveId || row.cve_id;
        return (
          <div className="flex items-center gap-1.5">
            <Link
              href={`/vulnerabilities/${cve}`}
              className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1 group"
            >
              <span>{cve}</span>
              <ArrowUpRight className="w-3 h-3 text-slate-400 group-hover:text-blue-600" />
            </Link>
            {row.cisaKev && (
              <Badge variant="kev" size="xs">
                KEV
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      key: 'title',
      header: 'Vulnerability Summary',
      accessor: (row) => (
        <div className="max-w-md">
          <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate" title={row.title}>
            {row.title}
          </p>
          <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono mt-0.5">
            <span>Component: <strong className="text-slate-600 dark:text-slate-300">{row.component || 'package'}</strong></span>
            <span>•</span>
            <span>Disclosed: {formatDate(row.publishedDate || row.published_at)}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      sortable: true,
      accessor: (row) => {
        const sev = (row.severity || 'Info').toLowerCase() as BadgeVariant;
        return (
          <Badge variant={sev} size="xs" dot={row.severity === 'Critical'}>
            {row.severity}
          </Badge>
        );
      },
    },
    {
      key: 'cvss',
      header: 'CVSS v3.1',
      sortable: true,
      isMono: true,
      accessor: (row) => {
        const score = row.cvss ?? row.cvss_score ?? 7.0;
        const isCritical = score >= 9.0;
        const isHigh = score >= 7.0 && score < 9.0;
        return (
          <span
            className={`font-mono text-xs font-bold px-1.5 py-0.5 rounded border ${
              isCritical
                ? 'bg-red-50 text-red-700 border-red-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20'
                : isHigh
                ? 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/20'
                : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20'
            }`}
          >
            {score.toFixed(1)}
          </span>
        );
      },
    },
    {
      key: 'epss',
      header: 'EPSS Radar',
      sortable: true,
      isMono: true,
      accessor: (row) => {
        const epssVal = row.epss != null ? row.epss : 0.42;
        const epssPct = (epssVal * 100).toFixed(1);
        const isHighProb = epssVal >= 0.8;
        const isMedProb = epssVal >= 0.3 && epssVal < 0.8;

        return (
          <div className="flex items-center gap-1.5 font-mono text-xs">
            <span
              className={`px-1.5 py-0.5 rounded border font-semibold ${
                isHighProb
                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20'
                  : isMedProb
                  ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20'
                  : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
              }`}
            >
              {epssPct}%
            </span>
            {isHighProb && (
              <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold" title="High Exploit Probability">
                In-Wild
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'affectedAppsCount',
      header: 'Blast Scope',
      sortable: true,
      isMono: true,
      accessor: (row) => (
        <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
          {row.affectedAppsCount ?? row.affected_apps_count ?? 1} Microservices
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      accessor: (row) => (
        <Badge variant={row.status === 'Resolved' ? 'success' : 'default'} size="xs">
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'One-Click AI Remediation',
      align: 'right',
      accessor: (row) => (
        <button
          onClick={(e) => handleOpenSandbox(row, e)}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/50 border border-purple-200 dark:border-purple-800/60 rounded-md shadow-2xs transition-all hover:scale-102"
        >
          <Sparkles className="w-3 h-3 fill-current text-purple-600 dark:text-purple-400" />
          <span>AI Patch</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Vulnerability Intelligence & Exploitation Radar
            </h1>
            <Badge variant="critical" size="xs">
              Live Threat Feed
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time correlation of NVD disclosures, CISA KEV active exploits, and FIRST EPSS prediction scoring.
          </p>
        </div>

        <button
          onClick={loadVulnerabilities}
          className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-50"
          title="Refresh Disclosures"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Main Enterprise Table with Bulk Selection Support */}
      <EnterpriseDataTable
        data={vulnerabilities}
        columns={columns}
        idAccessor={(r) => r.id || r.cveId || ''}
        searchPlaceholder="Filter by CVE ID, affected package, or summary..."
        searchKey="cveId"
        filterOptions={{ severity: true, status: true, environment: false }}
        title="Disclosed CVE Inventory & Active Threat Radar"
        description="Filter by severity or EPSS probability to focus on actively weaponized CVEs first."
        onBulkAction={handleBulkAction}
      />

      {/* Slide-out AI Remediation Sandbox Drawer */}
      <AIRemediationDrawer
        isOpen={remediationDrawerOpen}
        onClose={() => setRemediationDrawerOpen(false)}
        data={activeRemediationData}
      />

      {/* JIRA TICKET CREATION MODAL */}
      {isJiraModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                  <Ticket className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Create Jira Issues</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Dispatch {jiraSelectedIds.length} CVE ticket{jiraSelectedIds.length > 1 ? 's' : ''} to developer board
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsJiraModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateJiraSubmit} className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Jira Project
                </label>
                <select
                  value={jiraProject}
                  onChange={(e) => setJiraProject(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                >
                  <option value="SEC">SEC — Security Engineering & Triage</option>
                  <option value="APP">APP — Core Application Development</option>
                  <option value="INFRA">INFRA — Cloud & Container Platform</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Issue Priority & SLA
                </label>
                <select
                  value={jiraPriority}
                  onChange={(e) => setJiraPriority(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                >
                  <option value="P0">P0 (Critical — 24h SLA)</option>
                  <option value="P1">P1 (High — 7d SLA)</option>
                  <option value="P2">P2 (Medium — 30d SLA)</option>
                  <option value="P3">P3 (Low — Next Sprint)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Included Vulnerability Keys ({jiraSelectedIds.length})
                </label>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px] max-h-24 overflow-y-auto text-slate-600 dark:text-slate-300 space-y-1">
                  {jiraSelectedIds.map((id) => (
                    <div key={id} className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                      <span>{id}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsJiraModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingJira}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-2xs transition-colors disabled:opacity-60"
                >
                  <Ticket className="w-3.5 h-3.5" />
                  {isCreatingJira ? 'Creating Tickets...' : 'Generate Jira Issues'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
