'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/lib/api';
import { Application } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import Link from 'next/link';
import { 
  LayoutGrid, 
  List, 
  Plus, 
  Search, 
  GitBranch, 
  ShieldAlert, 
  Clock, 
  ExternalLink,
  ArrowUpRight,
  Sparkles,
  Terminal,
  Activity,
  Play,
  Trash2,
  X,
  CheckCircle2,
  RefreshCw,
  FolderGit2
} from 'lucide-react';
import { EnterpriseDataTable, ColumnDef } from '@/components/ui/EnterpriseDataTable';

// Tech badge helper
const getTechBadge = (lang?: string) => {
  const normalized = (lang || '').toLowerCase();
  if (normalized.includes('python')) {
    return { bg: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900', label: 'PY', full: 'Python' };
  }
  if (normalized.includes('go')) {
    return { bg: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-900', label: 'GO', full: 'Go' };
  }
  if (normalized.includes('typescript')) {
    return { bg: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900', label: 'TS', full: 'TypeScript' };
  }
  if (normalized.includes('javascript') || normalized.includes('react')) {
    return { bg: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900', label: 'JS', full: 'JavaScript' };
  }
  if (normalized.includes('java')) {
    return { bg: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900', label: 'JV', full: 'Java' };
  }
  if (normalized.includes('node')) {
    return { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900', label: 'ND', full: 'Node.js' };
  }
  return { bg: 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700', label: 'APP', full: lang || 'App' };
};

export default function ApplicationsPage() {
  const { showToast } = useApp();
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filterEnv, setFilterEnv] = useState<string>('ALL');

  // Modal State for Registering App
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    repository_url: '',
    environment: 'Prod',
    language: 'TypeScript',
    framework: 'Next.js',
    description: '',
  });

  const loadApps = async () => {
    setLoading(true);
    try {
      const data = await api.getApplications();
      setApps(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApps();
  }, []);

  const handleCreateApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.repository_url) {
      showToast('Please provide both application name and repository URL', 'warning');
      return;
    }

    setFormSubmitting(true);
    try {
      const newApp = await api.createApplication(formData);
      setApps(prev => [newApp, ...prev]);
      showToast(`✓ Registered application ${newApp.name}`, 'success');
      setIsRegisterOpen(false);
      setFormData({
        name: '',
        repository_url: '',
        environment: 'Prod',
        language: 'TypeScript',
        framework: 'Next.js',
        description: '',
      });
    } catch (err) {
      showToast('Failed to register application', 'error');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleTriggerQuickScan = async (app: Application, e: React.MouseEvent) => {
    e.stopPropagation();
    showToast(`Initiating multi-vector security scan for ${app.name}...`, 'info');
    try {
      await api.triggerScan(app.id);
      showToast(`✓ Security scan completed for ${app.name}`, 'success');
    } catch {
      showToast('Scan failed to complete', 'error');
    }
  };

  const handleDeleteApp = async (appId: string, appName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(`Are you sure you want to archive ${appName}?`)) {
      try {
        await api.deleteApplication(appId);
        setApps(prev => prev.filter(a => a.id !== appId));
        showToast(`Archived application ${appName}`, 'warning');
      } catch {
        showToast('Failed to archive application', 'error');
      }
    }
  };

  const filteredApps = apps.filter(app => {
    if (filterEnv !== 'ALL' && (app.environment || '').toUpperCase() !== filterEnv) return false;
    return true;
  });

  // Columns for High-Density List View
  const columns: ColumnDef<Application>[] = [
    {
      key: 'name',
      header: 'Application',
      sortable: true,
      accessor: (row) => {
        const tech = getTechBadge(row.language);
        return (
          <div className="flex items-center gap-2.5">
            <span className={`w-6 h-6 rounded flex items-center justify-center font-mono text-[10px] font-bold border ${tech.bg}`}>
              {tech.label}
            </span>
            <div>
              <Link
                href={`/applications/${row.id}`}
                className="font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                {row.name}
              </Link>
              <div className="text-[10px] text-slate-400 font-mono">
                id: {row.id}
              </div>
            </div>
          </div>
        );
      }
    },
    {
      key: 'environment',
      header: 'Environment',
      sortable: true,
      accessor: (row) => (
        <Badge
          variant={
            (row.environment || '').toLowerCase() === 'prod'
              ? 'prod'
              : (row.environment || '').toLowerCase() === 'staging'
              ? 'staging'
              : 'dev'
          }
          size="xs"
        >
          {row.environment || 'Dev'}
        </Badge>
      )
    },
    {
      key: 'language',
      header: 'Runtime & Stack',
      sortable: true,
      isMono: true,
      accessor: (row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {row.language} ({row.framework || 'Core'})
        </span>
      )
    },
    {
      key: 'riskScore',
      header: 'Composite Risk Posture',
      sortable: true,
      isMono: true,
      accessor: (row) => {
        const score = row.riskScore || 0;
        const isHigh = score >= 75;
        const isMed = score >= 50 && score < 75;
        return (
          <div className="flex items-center gap-2">
            <span
              className={`font-mono font-bold text-xs ${
                isHigh ? 'text-rose-600 dark:text-rose-400' : isMed ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {score} / 100
            </span>
            <div className="w-16 bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  isHigh ? 'bg-rose-500' : isMed ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${score}%` }}
              />
            </div>
          </div>
        );
      }
    },
    {
      key: 'vulnCount',
      header: 'Open CVE Profile',
      accessor: (row) => {
        const counts = row.vulnCount || { critical: 0, high: 0, medium: 0, low: 0 };
        return (
          <div className="flex items-center gap-1.5 font-mono text-xs">
            <span className="px-1.5 py-0.5 rounded border border-red-200 bg-red-50 text-red-700 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20 font-bold">
              {counts.critical} Crit
            </span>
            <span className="px-1.5 py-0.5 rounded border border-orange-200 bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/20 font-medium">
              {counts.high} High
            </span>
          </div>
        );
      }
    },
    {
      key: 'lastScanDate',
      header: 'Last Scanned',
      sortable: true,
      isMono: true,
      accessor: (row) => (
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {formatDate(row.lastScanDate)}
        </span>
      )
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      accessor: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={(e) => handleTriggerQuickScan(row, e)}
            className="p-1.5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded transition-colors"
            title="Trigger Scan"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>
          <button
            onClick={(e) => handleDeleteApp(row.id, row.name, e)}
            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded transition-colors"
            title="Archive App"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Applications & Workloads
            </h1>
            <Badge variant="default" size="xs">
              {apps.length} Monitored
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time supply chain telemetry, SBOM inventory, and continuous vulnerability scans.
          </p>
        </div>

        {/* View Controls & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Environment Filter Pills */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
            {['ALL', 'PROD', 'STAGING', 'DEV'].map((env) => (
              <button
                key={env}
                onClick={() => setFilterEnv(env)}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  filterEnv === env
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {env}
              </button>
            ))}
          </div>

          {/* Grid vs List View Toggle */}
          <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-all ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md transition-all ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
              title="High-Density List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={loadApps}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-50"
            title="Refresh Applications"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => setIsRegisterOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Connect Repo
          </button>
        </div>
      </div>

      {/* VIEW MODE 1: GRID VIEW */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredApps.map((app) => {
            const tech = getTechBadge(app.language);
            const score = app.riskScore || 0;
            const isHigh = score >= 75;
            const isMed = score >= 50 && score < 75;
            const counts = app.vulnCount || { critical: 0, high: 0, medium: 0, low: 0 };

            return (
              <div key={app.id} className="relative group">
                <Link href={`/applications/${app.id}`}>
                  <Card className="hover:border-blue-500 dark:hover:border-blue-500 hover:shadow-md transition-all cursor-pointer h-full flex flex-col justify-between">
                    <CardContent className="p-5">
                      {/* Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center font-mono font-bold text-xs border shadow-2xs ${tech.bg}`}
                          >
                            {tech.label}
                          </div>

                          <div>
                            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex items-center gap-1">
                              {app.name}
                              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                            </h3>
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                              {tech.full}
                            </span>
                          </div>
                        </div>

                        <Badge
                          variant={
                            (app.environment || '').toLowerCase() === 'prod'
                              ? 'prod'
                              : (app.environment || '').toLowerCase() === 'staging'
                              ? 'staging'
                              : 'dev'
                          }
                          size="xs"
                        >
                          {app.environment || 'Dev'}
                        </Badge>
                      </div>

                      {/* Composite Risk Bar + Findings */}
                      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-500 dark:text-slate-400 font-medium">Risk Score</span>
                          <span
                            className={`font-mono font-bold ${
                              isHigh ? 'text-rose-600 dark:text-rose-400' : isMed ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {score} / 100
                          </span>
                        </div>

                        <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isHigh ? 'bg-rose-500' : isMed ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${score}%` }}
                          />
                        </div>

                        {/* Micro Severity Counters */}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-slate-400">Findings:</span>
                          <div className="flex items-center gap-1.5 font-mono text-[11px]">
                            <span className="text-red-700 bg-red-50 border border-red-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20 px-1.5 py-0.5 rounded font-bold">
                              {counts.critical} Crit
                            </span>
                            <span className="text-orange-700 bg-orange-50 border border-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/20 px-1.5 py-0.5 rounded font-medium">
                              {counts.high} High
                            </span>
                          </div>
                        </div>
                      </div>
                    </CardContent>

                    {/* Card Footer */}
                    <div className="px-5 py-2.5 bg-slate-50/60 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 font-mono flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {formatDate(app.lastScanDate)}
                      </span>
                      <button
                        onClick={(e) => handleTriggerQuickScan(app, e)}
                        className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-sans font-medium text-[11px]"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        Scan Now
                      </button>
                    </div>
                  </Card>
                </Link>
              </div>
            );
          })}
        </div>
      ) : (
        /* VIEW MODE 2: HIGH-DENSITY LIST VIEW */
        <EnterpriseDataTable
          data={filteredApps}
          columns={columns}
          idAccessor={(r) => r.id}
          searchPlaceholder="Filter applications by name, runtime, or team..."
          searchKey="name"
          filterOptions={{ severity: false, status: false, environment: false }}
          onRowClick={(row) => {
            window.location.href = `/applications/${row.id}`;
          }}
        />
      )}

      {/* CONNECT REPOSITORY / REGISTER APPLICATION MODAL */}
      {isRegisterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                  <FolderGit2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Connect Repository</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Onboard microservice or application for automated AppSec gates</p>
                </div>
              </div>
              <button
                onClick={() => setIsRegisterOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateApp} className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Application Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. billing-service, checkout-worker"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Repository URL <span className="text-red-500">*</span>
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://github.com/acme-corp/billing-service"
                  value={formData.repository_url}
                  onChange={(e) => setFormData({ ...formData, repository_url: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Environment
                  </label>
                  <select
                    value={formData.environment}
                    onChange={(e) => setFormData({ ...formData, environment: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Prod">Production</option>
                    <option value="Staging">Staging</option>
                    <option value="Dev">Development</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Primary Runtime
                  </label>
                  <select
                    value={formData.language}
                    onChange={(e) => setFormData({ ...formData, language: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="TypeScript">TypeScript</option>
                    <option value="Python">Python</option>
                    <option value="Go">Go</option>
                    <option value="Java">Java</option>
                    <option value="JavaScript">JavaScript</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Framework / Architecture
                </label>
                <input
                  type="text"
                  placeholder="e.g. FastAPI, Gin, Next.js, Spring Boot"
                  value={formData.framework}
                  onChange={(e) => setFormData({ ...formData, framework: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description / Service Purpose
                </label>
                <textarea
                  rows={2}
                  placeholder="Service handling billing webhook dispatch and automated reconciliation..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRegisterOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-2xs transition-colors disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {formSubmitting ? 'Registering...' : 'Register Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
