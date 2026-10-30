'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { PipelineStatus } from '@/components/pipelines/PipelineStatus';
import { Badge } from '@/components/ui/Badge';
import { useApp } from '@/context/AppContext';
import { GitCommit, Play, Filter, CheckCircle2, AlertTriangle, ShieldCheck, RefreshCw, Plus, X } from 'lucide-react';

export default function PipelinesPage() {
  const { showToast } = useApp();
  const [pipelines, setPipelines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'ALL' | 'FAILED' | 'RUNNING' | 'SUCCESS'>('ALL');
  
  // Trigger modal state
  const [isTriggerModalOpen, setIsTriggerModalOpen] = useState(false);
  const [targetApp, setTargetApp] = useState('payment-gateway');
  const [isTriggering, setIsTriggering] = useState(false);

  const loadPipelines = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.getPipelines();
      setPipelines(data);
    } catch (e) {
      console.error(e);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadPipelines();
  }, []);

  // Live polling when pipelines are running
  useEffect(() => {
    const hasRunning = pipelines.some(p => (p.status || '').toLowerCase() === 'running');
    if (!hasRunning) return;

    const interval = setInterval(() => {
      loadPipelines(true);
    }, 2500);

    return () => clearInterval(interval);
  }, [pipelines]);

  const handleTriggerPipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTriggering(true);
    showToast(`Dispatching CI/CD security gate run for ${targetApp}...`, 'info');
    try {
      const newRun = await api.triggerPipeline(targetApp);
      setPipelines(prev => [newRun, ...prev]);
      showToast(`✓ Pipeline dispatched for ${targetApp}`, 'success');
      setIsTriggerModalOpen(false);
    } catch {
      showToast('Failed to trigger pipeline', 'error');
    } finally {
      setIsTriggering(false);
    }
  };

  const filteredRuns = pipelines.filter((run) => {
    const st = (run.status || '').toLowerCase();
    if (filter === 'FAILED') return st === 'failed';
    if (filter === 'RUNNING') return st === 'running';
    if (filter === 'SUCCESS') return st === 'success' || st === 'passed';
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              CI/CD Pipeline Security Steppers
            </h1>
            <Badge variant="default" size="xs">
              Jenkins & GitLab CI/CD
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time pipeline gate execution with inlined log triage and automated admission control.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Filter Pills */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
            {(['ALL', 'FAILED', 'RUNNING', 'SUCCESS'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 rounded-md font-medium transition-all ${
                  filter === tab
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab === 'ALL' ? 'All Pipelines' : tab.charAt(0) + tab.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <button
            onClick={() => loadPipelines()}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-50"
            title="Refresh Pipelines"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => setIsTriggerModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-2xs transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Trigger Pipeline
          </button>
        </div>
      </div>

      {/* Pipeline Cards List */}
      <div className="space-y-3">
        {filteredRuns.length > 0 ? (
          filteredRuns.map((run) => (
            <PipelineStatus key={run.id} run={run as any} onRerun={() => loadPipelines(true)} />
          ))
        ) : (
          <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
            No pipeline runs found matching the selected filter.
          </div>
        )}
      </div>

      {/* TRIGGER PIPELINE MODAL */}
      {isTriggerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                  <Play className="w-4 h-4 fill-current" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Dispatch CI/CD Gate</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Run automated build, scan, and OPA admission test</p>
                </div>
              </div>
              <button
                onClick={() => setIsTriggerModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleTriggerPipeline} className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Application
                </label>
                <select
                  value={targetApp}
                  onChange={(e) => setTargetApp(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                >
                  <option value="payment-gateway">payment-gateway (Python/FastAPI)</option>
                  <option value="user-auth-service">user-auth-service (Go/Gin)</option>
                  <option value="frontend-dashboard">frontend-dashboard (TypeScript/React)</option>
                  <option value="inventory-api">inventory-api (Python/Flask)</option>
                  <option value="reporting-worker">reporting-worker (Node.js/Express)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Pipeline Runner
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg border border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium">
                    GitLab CI/CD (OPA Gate)
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    Jenkins Pipeline
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsTriggerModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isTriggering}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-2xs transition-colors disabled:opacity-60"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {isTriggering ? 'Dispatching...' : 'Start Pipeline Run'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
