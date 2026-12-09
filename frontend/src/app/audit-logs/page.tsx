'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { AuditLogItem } from '@/lib/types';
import { 
  ScrollText, 
  ShieldCheck, 
  Search, 
  RefreshCw, 
  Filter, 
  User, 
  Server, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  Lock,
  ChevronDown,
  ChevronRight,
  Clock
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useApp } from '@/context/AppContext';
import { formatDate } from '@/lib/utils';

export default function AuditLogsPage() {
  const { showToast, user } = useApp();
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const canViewAudit = Boolean(
    user && ['owner', 'admin', 'security_engineer'].includes(user.role)
  );

  const loadLogs = async () => {
    if (user && !canViewAudit) {
      setAccessDenied(true);
      setLogs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setAccessDenied(false);
    try {
      const data = await api.getAuditLogs();
      setLogs(data);
    } catch (e: any) {
      if (String(e?.message || '').includes('403')) {
        setAccessDenied(true);
        showToast('Access restricted: Audit logs require Security Engineer, Admin, or Owner role.', 'warning');
      } else {
        console.warn('Failed to load audit logs:', e);
        showToast('Failed to load audit logs', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [canViewAudit]);

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.actor_email.toLowerCase().includes(search.toLowerCase()) ||
      (log.actor_name && log.actor_name.toLowerCase().includes(search.toLowerCase())) ||
      (log.resource_id && log.resource_id.toLowerCase().includes(search.toLowerCase()));

    const matchesAction = 
      actionFilter === 'ALL' || log.action === actionFilter;

    const matchesStatus = 
      statusFilter === 'ALL' || log.status.toUpperCase() === statusFilter;

    return matchesSearch && matchesAction && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <ScrollText className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Immutable Security Audit Log
            </h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
              SOC 2 / ISO 27001 Compliant
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tamper-evident chronological audit trail recording all authentication events, scan triggers, policy mutations, and gate decisions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadLogs}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors shadow-2xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Trail
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Filter by actor email, name, or resource ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500 font-mono"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="text-xs bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:border-emerald-500 font-medium"
          >
            <option value="ALL">All Actions</option>
            <option value="GATE_EVALUATION">GATE_EVALUATION</option>
            <option value="POLICY_UPDATE">POLICY_UPDATE</option>
            <option value="SCAN_TRIGGERED">SCAN_TRIGGERED</option>
            <option value="REMEDIATION_APPROVED">REMEDIATION_APPROVED</option>
            <option value="AUTH_LOGIN">AUTH_LOGIN</option>
            <option value="INTEGRATION_CONFIGURED">INTEGRATION_CONFIGURED</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:border-emerald-500 font-medium"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="BLOCKED">BLOCKED</option>
            <option value="FAILED">FAILED</option>
          </select>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-mono font-bold text-slate-500 tracking-wider">
              <tr>
                <th className="py-3 px-4">Timestamp (UTC)</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Resource Scope</th>
                <th className="py-3 px-4">IP Address</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {filteredLogs.map((log) => {
                const isExpanded = expandedLogId === log.id;
                return (
                  <React.Fragment key={log.id}>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDate(log.created_at)}
                      </td>
                      <td className="py-3 px-4 text-slate-900 dark:text-white font-medium">
                        <div className="font-sans font-semibold text-xs">{log.actor_name || 'System'}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{log.actor_email}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[10px]">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                        <div className="text-[10px] text-slate-400 uppercase">{log.resource_type}</div>
                        <div className="font-semibold">{log.resource_id || '—'}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 text-[11px]">
                        {log.ip_address || '127.0.0.1'}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={
                          log.status === 'SUCCESS' ? 'success' :
                          log.status === 'BLOCKED' ? 'critical' : 'warning'
                        }>
                          {log.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                          className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                        >
                          {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                      </td>
                    </tr>
                    {isExpanded && log.details && (
                      <tr className="bg-slate-50/70 dark:bg-slate-950">
                        <td colSpan={7} className="p-4">
                          <div className="p-3 rounded-lg bg-slate-900 text-slate-300 font-mono text-[11px] overflow-x-auto border border-slate-800">
                            <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
                              Event Payload Context
                            </span>
                            <pre>{JSON.stringify(log.details, null, 2)}</pre>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredLogs.length === 0 && !loading && (
          <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-xs">
            {accessDenied
              ? 'Access restricted: Security Audit Logs require Security Engineer, Admin, or Owner role.'
              : 'No audit events matched your search criteria.'}
          </div>
        )}
      </div>
    </div>
  );
}
