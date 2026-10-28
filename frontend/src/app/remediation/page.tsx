'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { RemediationCard } from '@/components/remediation/RemediationCard';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent } from '@/components/ui/Card';
import { useApp } from '@/context/AppContext';
import { Wrench, CheckCircle2, Clock, GitPullRequest, ArrowRight, ShieldCheck, RefreshCw } from 'lucide-react';

export default function RemediationPage() {
  const { showToast } = useApp();
  const [remediations, setRemediations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'ALL' | 'Pending' | 'In Progress' | 'Validated' | 'Deployed'>('ALL');

  const loadRemediations = async () => {
    setLoading(true);
    try {
      const data = await api.getRemediations();
      setRemediations(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRemediations();
  }, []);

  const handleStatusChange = (id: string, newStatus: string) => {
    setRemediations(prev =>
      prev.map(r => (r.id === id ? { ...r, status: newStatus } : r))
    );
  };

  const filteredRemediations = remediations.filter((rem) => {
    if (filter === 'ALL') return true;
    return rem.status === filter;
  });

  const activeCount = remediations.filter(r => r.status === 'Pending' || r.status === 'In Progress').length;
  const deployedCount = remediations.filter(r => r.status === 'Deployed' || r.status === 'Validated').length;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Automated Remediation Workflows
            </h1>
            <Badge variant="success" size="xs">
              Closed-Loop DevOps
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Authorize dependency version bumps, verify automated test suites, and safe redeployments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Filter Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
            {(['ALL', 'Pending', 'In Progress', 'Validated', 'Deployed'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 rounded-md font-medium transition-all ${
                  filter === tab
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab === 'ALL' ? 'All Workflows' : tab}
              </button>
            ))}
          </div>

          <button
            onClick={loadRemediations}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-50"
            title="Refresh Workflows"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Metrics Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center gap-3">
          <div className="p-2 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-lg">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-medium">Mean Time to Remediate</span>
            <p className="text-lg font-bold font-mono text-slate-900 dark:text-white">5.2 Days</p>
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center gap-3">
          <div className="p-2 bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 rounded-lg">
            <GitPullRequest className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-medium">Automated PR Success Rate</span>
            <p className="text-lg font-bold font-mono text-purple-700 dark:text-purple-400">92.4%</p>
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center gap-3">
          <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-lg">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-medium">Validated & Deployed Fixes</span>
            <p className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-400">{deployedCount} Patches</p>
          </div>
        </div>
      </div>

      {/* Remediation Cards */}
      <div className="space-y-3">
        {filteredRemediations.length > 0 ? (
          filteredRemediations.map((rem) => (
            <RemediationCard key={rem.id} remediation={rem} onStatusChange={handleStatusChange} />
          ))
        ) : (
          <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
            No remediation workflows match the selected filter.
          </div>
        )}
      </div>
    </div>
  );
}
