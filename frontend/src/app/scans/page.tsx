'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { EnterpriseDataTable, ColumnDef } from '@/components/ui/EnterpriseDataTable';
import { useApp } from '@/context/AppContext';
import { Play, Activity, CheckCircle2, ShieldAlert, Sparkles, Terminal, RefreshCw, Layers } from 'lucide-react';

export default function ScansPage() {
  const { showToast } = useApp();
  const [scanRunning, setScanRunning] = useState(false);
  const [scanList, setScanList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadScans = async () => {
    setLoading(true);
    try {
      const data = await api.getScans();
      setScanList(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadScans();
  }, []);

  const handleTriggerScan = async () => {
    setScanRunning(true);
    showToast('Orchestrating multi-vector scans (Grype, Trivy, Gitleaks, Semgrep)...', 'info');
    try {
      const result = await api.triggerAllScans();
      if (Array.isArray(result) && result.length > 0) {
        setScanList(prev => [...result, ...prev]);
      } else {
        await loadScans();
      }
      showToast('✓ Scans completed across all monitored microservices', 'success');
    } catch (e) {
      showToast('Scan orchestration failed', 'error');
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
        <Badge variant="default" size="xs">
          {row.type || row.scan_type || 'Dependency'} Scanner
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Gate Outcome',
      sortable: true,
      accessor: (row) => {
        const st = (row.status || 'Passed').toLowerCase();
        const isPassed = st === 'passed' || st === 'completed';
        const isFailed = st === 'failed';
        return (
          <Badge
            variant={isPassed ? 'success' : isFailed ? 'failed' : 'high'}
            size="xs"
            dot={isFailed}
          >
            {row.status}
          </Badge>
        );
      },
    },
    {
      key: 'findings',
      header: 'Findings (Critical / High)',
      accessor: (row) => {
        const crit = row.critical_count ?? row.findings?.critical ?? 0;
        const high = row.high_count ?? row.findings?.high ?? 0;
        return (
          <div className="flex items-center gap-1.5 font-mono text-xs">
            <span
              className={`px-1.5 py-0.5 rounded border ${
                crit > 0
                  ? 'bg-red-50 text-red-700 border-red-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20 font-bold'
                  : 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
              }`}
            >
              {crit} Critical
            </span>
            <span
              className={`px-1.5 py-0.5 rounded border ${
                high > 0
                  ? 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/20 font-medium'
                  : 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
              }`}
            >
              {high} High
            </span>
          </div>
        );
      },
    },
    {
      key: 'date',
      header: 'Execution Timestamp',
      sortable: true,
      isMono: true,
      accessor: (row) => (
        <span className="text-slate-500 dark:text-slate-400 text-[11px]">
          {formatDate(row.date || row.started_at)}
        </span>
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
              Multi-Vector Security Scanners
            </h1>
            <Badge variant="default" size="xs">
              {scanList.length} Scans Indexed
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Orchestrated SAST, Gitleaks Secret Detection, Grype Dependencies, and Trivy Container analysis.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadScans}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-50"
            title="Refresh Scan History"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleTriggerScan}
            disabled={scanRunning}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-2xs transition-colors disabled:opacity-60"
          >
            <Play className={`w-3.5 h-3.5 fill-current ${scanRunning ? 'animate-spin' : ''}`} />
            {scanRunning ? 'Orchestrating Scans...' : 'Run Scheduled Scans'}
          </button>
        </div>
      </div>

      <EnterpriseDataTable
        data={scanList}
        columns={columns}
        idAccessor={(r) => r.id}
        searchPlaceholder="Filter scan records by application name or scanner type..."
        searchKey="app"
        filterOptions={{ severity: false, status: true, environment: false }}
        title="Execution History & Audit Trail"
        description="Every scan result is evaluated against OPA security gates before artifact promotion"
      />
    </div>
  );
}
