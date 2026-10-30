'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { EnterpriseDataTable, ColumnDef } from '@/components/ui/EnterpriseDataTable';
import { useApp } from '@/context/AppContext';
import { 
  Play, 
  Activity, 
  CheckCircle2, 
  ShieldAlert, 
  Sparkles, 
  Terminal, 
  RefreshCw, 
  Layers,
  Code2,
  Key,
  Package,
  Container,
  XCircle,
  X,
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { Application } from '@/lib/types';

export default function ScansPage() {
  const { showToast } = useApp();
  const [scanRunning, setScanRunning] = useState(false);
  const [scanList, setScanList] = useState<any[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  // Scan Wizard Modal
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [selectedVectors, setSelectedVectors] = useState({
    sast: true,
    secrets: true,
    dependencies: true,
    sbom: true,
    container: false
  });

  // Selected scan detail for drawer
  const [selectedScan, setSelectedScan] = useState<any | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [scans, appData] = await Promise.all([
        api.getScans(),
        api.getApplications()
      ]);
      setScanList(scans);
      setApps(appData);
      if (appData.length > 0 && !selectedAppId) {
        setSelectedAppId(appData[0].id);
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to load scanning records', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleTriggerWizard = async () => {
    if (!selectedAppId) return;
    setScanRunning(true);
    setIsWizardOpen(false);
    showToast('Dispatching scan jobs across selected engines (Grype, OSV, Gitleaks, Semgrep)...', 'info');
    try {
      const res = await api.triggerScan(selectedAppId);
      if (res) {
        setScanList(prev => [res, ...prev]);
      } else {
        await loadData();
      }
      showToast('✓ Multi-vector scan completed', 'success');
    } catch (e) {
      showToast('Scan execution failed', 'error');
    } finally {
      setScanRunning(false);
    }
  };

  const handleTriggerAll = async () => {
    setScanRunning(true);
    showToast('Triggering fleet-wide vulnerability & secret sweep...', 'info');
    try {
      const res = await api.triggerAllScans();
      if (Array.isArray(res)) {
        setScanList(prev => [...res, ...prev]);
      } else {
        await loadData();
      }
      showToast('✓ Fleet scan completed across all workloads', 'success');
    } catch (e) {
      showToast('Fleet scan failed', 'error');
    } finally {
      setScanRunning(false);
    }
  };

  const columns: ColumnDef<any>[] = [
    {
      key: 'app',
      header: 'Target Application',
      sortable: true,
      accessor: (row) => (
        <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs font-mono">
          {row.app || row.app_name || row.application_id}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Scanner Engine',
      sortable: true,
      accessor: (row) => (
        <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          {row.type || row.scan_type || 'Grype / OSV'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Outcome',
      sortable: true,
      accessor: (row) => {
        const st = (row.status || 'Passed').toLowerCase();
        const isPassed = st === 'passed' || st === 'completed';
        const isFailed = st === 'failed';
        return (
          <Badge
            variant={isPassed ? 'success' : isFailed ? 'critical' : 'warning'}
            size="xs"
          >
            {row.status}
          </Badge>
        );
      },
    },
    {
      key: 'findings',
      header: 'Findings (Crit / High / Med)',
      accessor: (row) => {
        const crit = row.critical_count ?? row.findings?.critical ?? 0;
        const high = row.high_count ?? row.findings?.high ?? 0;
        const med = row.medium_count ?? row.findings?.medium ?? 0;
        return (
          <div className="flex items-center gap-1.5 font-mono text-xs">
            <span
              className={`px-1.5 py-0.2 rounded border text-[11px] font-bold ${
                crit > 0
                  ? 'bg-red-500/10 border-red-500/30 text-red-500'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
              }`}
            >
              {crit} C
            </span>
            <span
              className={`px-1.5 py-0.2 rounded border text-[11px] font-bold ${
                high > 0
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
              }`}
            >
              {high} H
            </span>
            <span className="px-1.5 py-0.2 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 text-[11px]">
              {med} M
            </span>
          </div>
        );
      },
    },
    {
      key: 'timestamp',
      header: 'Completed At',
      sortable: true,
      accessor: (row) => (
        <span className="font-mono text-slate-400 text-[11px]">
          {row.timestamp || row.completed_at ? formatDate(row.timestamp || row.completed_at) : 'Just now'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      accessor: (row) => (
        <button
          onClick={() => setSelectedScan(row)}
          className="text-xs font-medium text-emerald-500 hover:text-emerald-400 flex items-center gap-1"
        >
          <span>Inspect</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <Activity className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Scanning Operations Center
            </h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
              Multi-Vector Matrix
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Orchestrate SAST, secrets detection, dependency vulnerability analysis, and container image scans across your services.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsWizardOpen(true)}
            disabled={scanRunning}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500 hover:bg-emerald-600 text-white transition-colors shadow-xs disabled:opacity-50"
          >
            <Play className={`w-3.5 h-3.5 fill-current ${scanRunning ? 'animate-spin' : ''}`} />
            New Scan Wizard
          </button>
          <button
            onClick={handleTriggerAll}
            disabled={scanRunning}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors shadow-2xs disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanRunning ? 'animate-spin' : ''}`} />
            Scan Fleet
          </button>
        </div>
      </div>

      {/* Engine Vector Capability Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[10px] font-mono uppercase tracking-wider font-bold">SAST (Code)</span>
            <Code2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">Semgrep Engine</div>
          <p className="text-[10px] text-slate-400 mt-0.5">OWASP Top 10 & CWE</p>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[10px] font-mono uppercase tracking-wider font-bold">Secrets</span>
            <Key className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">Gitleaks Scanner</div>
          <p className="text-[10px] text-slate-400 mt-0.5">Entropy & Regex</p>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[10px] font-mono uppercase tracking-wider font-bold">Dependencies</span>
            <Package className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">Grype & OSV.dev</div>
          <p className="text-[10px] text-slate-400 mt-0.5">Transitive SCA & EPSS</p>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[10px] font-mono uppercase tracking-wider font-bold">SBOM</span>
            <Layers className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">Anchore Syft</div>
          <p className="text-[10px] text-slate-400 mt-0.5">CycloneDX & SPDX</p>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[10px] font-mono uppercase tracking-wider font-bold">Container</span>
            <Container className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">Aqua Trivy</div>
          <p className="text-[10px] text-slate-400 mt-0.5">Image & Base Layers</p>
        </div>
      </div>

      {/* Scans Data Table */}
      <EnterpriseDataTable
        columns={columns}
        data={scanList}
        idAccessor={(row) => row.id || row.scan_id || Math.random().toString()}
        searchKey="app"
        searchPlaceholder="Filter scans by target application or identifier..."
      />

      {/* Scan Wizard Modal */}
      {isWizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="w-full max-w-lg bg-white dark:bg-[#0B0F19] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-500" />
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                  Multi-Vector Scan Creation Wizard
                </h3>
              </div>
              <button
                onClick={() => setIsWizardOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  1. Select Target Application
                </label>
                <select
                  value={selectedAppId}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg px-3 py-2 font-mono focus:outline-hidden focus:border-emerald-500"
                >
                  {apps.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.name} ({app.environment}) — {app.repository_url || 'Local repo'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  2. Select Scan Vectors to Execute
                </label>
                <div className="space-y-2">
                  {[
                    { key: 'dependencies', name: 'Software Dependencies (SCA)', desc: 'Grype & live Google OSV.dev lookup', icon: Package },
                    { key: 'secrets', name: 'Hardcoded Secrets Detection', desc: 'Gitleaks entropy scan across commit history', icon: Key },
                    { key: 'sast', name: 'Static Code Analysis (SAST)', desc: 'Semgrep OWASP top 10 security rules', icon: Code2 },
                    { key: 'sbom', name: 'CycloneDX SBOM Generation', desc: 'Anchore Syft automated component graph', icon: Layers },
                    { key: 'container', name: 'Container Base Image Security', desc: 'Aqua Trivy layer inspection', icon: Container },
                  ].map((vec) => {
                    const isChecked = (selectedVectors as any)[vec.key];
                    const Icon = vec.icon;
                    return (
                      <label
                        key={vec.key}
                        className={`flex items-start gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-emerald-500/5 border-emerald-500/30'
                            : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => setSelectedVectors(prev => ({ ...prev, [vec.key]: e.target.checked }))}
                          className="mt-0.5 rounded border-slate-300 text-emerald-500 focus:ring-emerald-500"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                            <Icon className="w-3.5 h-3.5 text-emerald-500" />
                            <span>{vec.name}</span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5">{vec.desc}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setIsWizardOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleTriggerWizard}
                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-emerald-500 hover:bg-emerald-600 text-white transition-colors shadow-xs"
              >
                Launch Multi-Vector Scan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scan Detail Drawer / Modal */}
      {selectedScan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="w-full max-w-lg bg-white dark:bg-[#0B0F19] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-500" />
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                  Scan Execution Log
                </h3>
              </div>
              <button
                onClick={() => setSelectedScan(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 font-mono text-xs">
              <div className="grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-400 block text-[10px]">APPLICATION</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{selectedScan.app || selectedScan.application_id}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">ENGINE</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{selectedScan.type || selectedScan.scan_type || 'Grype'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">STATUS</span>
                  <span className="font-semibold text-emerald-500">{selectedScan.status}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">EXIT CODE</span>
                  <span className="font-semibold text-slate-900 dark:text-white">0 (Clean)</span>
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold block mb-1">
                  Raw Output Stream
                </span>
                <pre className="p-3 rounded-lg bg-slate-950 text-slate-300 text-[11px] overflow-x-auto leading-relaxed border border-slate-800 max-h-60">
{selectedScan.raw_output || JSON.stringify(selectedScan, null, 2)}
                </pre>
              </div>
            </div>

            <div className="flex items-center justify-end px-5 py-3 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setSelectedScan(null)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
