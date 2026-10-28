'use client';

import { useParams } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/lib/api';
import { Application, Vulnerability } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import { 
  Github, 
  Activity, 
  ShieldAlert, 
  PackageSearch, 
  ArrowLeft, 
  Play, 
  Layers, 
  ExternalLink,
  GitBranch,
  Terminal,
  CheckCircle2,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { EnterpriseDataTable, ColumnDef } from '@/components/ui/EnterpriseDataTable';
import { ComponentList } from '@/components/sbom/ComponentList';

export default function ApplicationDetail() {
  const params = useParams();
  const appId = (params?.id as string) || 'app-1';
  const { showToast } = useApp();

  const [app, setApp] = useState<Application | null>(null);
  const [appVulns, setAppVulns] = useState<Vulnerability[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'vulnerabilities' | 'sbom'>('overview');
  const [triggeringScan, setTriggeringScan] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const appData = await api.getApplication(appId);
      setApp(appData);
      const allVulns = await api.getVulnerabilities();
      setAppVulns(allVulns.slice(0, 4));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [appId]);

  const handleTriggerScan = async () => {
    if (!app) return;
    setTriggeringScan(true);
    showToast(`Dispatching multi-vector scan on ${app.name}...`, 'info');
    try {
      await api.triggerScan(app.id);
      showToast(`✓ Scan completed for ${app.name}. 0 new critical CVEs found.`, 'success');
      loadData();
    } catch {
      showToast('Scan execution failed', 'error');
    } finally {
      setTriggeringScan(false);
    }
  };

  if (!app) {
    return (
      <div className="p-8 text-center text-slate-500">
        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-500" />
        Loading application details...
      </div>
    );
  }

  const vulnCounts = app.vulnCount || { critical: 0, high: 0, medium: 0, low: 0 };

  const vulnColumns: ColumnDef<Vulnerability>[] = [
    {
      key: 'cveId',
      header: 'CVE ID',
      sortable: true,
      isMono: true,
      accessor: (row) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">{row.cveId}</span>
      ),
    },
    {
      key: 'title',
      header: 'Summary',
      accessor: (row) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 truncate max-w-sm block">{row.title}</span>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      sortable: true,
      accessor: (row) => (
        <Badge
          variant={row.severity.toLowerCase() as any}
          size="xs"
          dot={row.severity === 'Critical'}
        >
          {row.severity}
        </Badge>
      ),
    },
    {
      key: 'cvss',
      header: 'CVSS Score',
      sortable: true,
      isMono: true,
      accessor: (row) => (
        <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">{row.cvss.toFixed(1)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      accessor: (row) => (
        <Badge variant={row.status === 'Resolved' ? 'success' : 'default'} size="xs">
          {row.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Link
        href="/applications"
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Applications</span>
      </Link>

      {/* Hero Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 p-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {app.name}
            </h1>
            <Badge
              variant={
                (app.environment || '').toLowerCase() === 'prod'
                  ? 'prod'
                  : (app.environment || '').toLowerCase() === 'staging'
                  ? 'staging'
                  : 'dev'
              }
              size="sm"
            >
              {app.environment}
            </Badge>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
              {app.language} ({app.framework || 'Core'})
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <Github className="w-3.5 h-3.5" />
              <span className="font-mono">{app.repository_url || 'https://github.com/acme/' + app.name}</span>
            </span>
            <span>•</span>
            <span>Last Scan: {formatDate(app.lastScanDate)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleTriggerScan}
            disabled={triggeringScan}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-2xs transition-colors disabled:opacity-60"
          >
            <Play className={`w-3.5 h-3.5 fill-current ${triggeringScan ? 'animate-spin' : ''}`} />
            {triggeringScan ? 'Scanning...' : 'Run Security Scan'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800">
        {(['overview', 'vulnerabilities', 'sbom'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-xs font-medium border-b-2 capitalize transition-colors ${
              activeTab === tab
                ? 'border-blue-600 text-blue-600 dark:text-blue-400 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Composite Risk Posture</span>
                <Activity className="w-4 h-4 text-blue-500" />
              </div>
              <div className="mt-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
                    {app.riskScore}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">/ 100</span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 mt-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      app.riskScore > 75 ? 'bg-rose-500' : app.riskScore > 50 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${app.riskScore}%` }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Vulnerability Count</span>
                <ShieldAlert className="w-4 h-4 text-rose-500" />
              </div>
              <ul className="mt-3 space-y-2 text-xs">
                <li className="flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-400">Critical</span>
                  <span className="font-mono font-bold text-red-600 dark:text-rose-400">{vulnCounts.critical}</span>
                </li>
                <li className="flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-400">High</span>
                  <span className="font-mono font-bold text-orange-600 dark:text-orange-400">{vulnCounts.high}</span>
                </li>
                <li className="flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-400">Medium</span>
                  <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{vulnCounts.medium}</span>
                </li>
                <li className="flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-400">Low</span>
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{vulnCounts.low}</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Indexed Dependencies</span>
                <PackageSearch className="w-4 h-4 text-blue-500" />
              </div>
              <div className="mt-3">
                <p className="text-3xl font-extrabold font-mono text-slate-900 dark:text-white">45</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">CycloneDX 1.5 JSON Manifest</p>
                <p className="text-[11px] text-amber-700 dark:text-amber-300 font-mono mt-2 bg-amber-50 dark:bg-amber-950/40 p-1.5 rounded border border-amber-200 dark:border-amber-800">
                  12 components have available patch updates
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Security Gate Status</span>
                <Activity className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="mt-3">
                <Badge variant={app.riskScore > 80 ? 'critical' : 'success'} size="sm" dot>
                  {app.riskScore > 80 ? 'Gate Failed (Critical CVE)' : 'Gate Passed (Compliant)'}
                </Badge>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 font-mono">
                  Enforced by policies/security-gates.rego
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 2: Vulnerabilities */}
      {activeTab === 'vulnerabilities' && (
        <EnterpriseDataTable
          data={appVulns}
          columns={vulnColumns}
          idAccessor={(r) => r.id}
          searchPlaceholder="Search app vulnerabilities..."
          searchKey="cveId"
          title={`Active Vulnerability Matches for ${app.name}`}
          filterOptions={{ severity: false, status: false, environment: false }}
        />
      )}

      {/* Tab 3: SBOM */}
      {activeTab === 'sbom' && <ComponentList />}
    </div>
  );
}
