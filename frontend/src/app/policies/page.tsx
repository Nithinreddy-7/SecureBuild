'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { PolicyItem } from '@/lib/types';
import { 
  FileCode2, 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  ToggleLeft, 
  ToggleRight, 
  Search, 
  RefreshCw, 
  Code2, 
  ExternalLink,
  BookOpen,
  CheckCircle2,
  Lock,
  Layers
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useApp } from '@/context/AppContext';

export default function PoliciesPage() {
  const { showToast } = useApp();
  const [policies, setPolicies] = useState<PolicyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [activeTab, setActiveTab] = useState<'rules' | 'rego'>('rules');
  const [regoSource, setRegoSource] = useState<string>('');
  const [regoLoading, setRegoLoading] = useState(false);

  const loadPolicies = async () => {
    setLoading(true);
    try {
      const data = await api.getPolicies();
      setPolicies(data);
    } catch (e) {
      console.error(e);
      showToast('Failed to load OPA policy rules', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadRego = async () => {
    setRegoLoading(true);
    try {
      const res = await api.getRegoPolicy();
      setRegoSource(res.content || '# No Rego file content available');
    } catch (e) {
      console.error(e);
      setRegoSource('# Error loading policies/security-gates.rego');
    } finally {
      setRegoLoading(false);
    }
  };

  useEffect(() => {
    loadPolicies();
  }, []);

  const handleToggle = async (ruleId: string, currentEnforced: boolean) => {
    try {
      const res = await api.togglePolicy(ruleId);
      setPolicies(prev => prev.map(p => p.rule_id === ruleId ? { ...p, enforced: res.enforced } : p));
      showToast(
        `Policy ${ruleId} is now ${res.enforced ? 'ENFORCED (Active)' : 'DISABLED (Bypassed)'}`,
        res.enforced ? 'success' : 'info'
      );
    } catch (e) {
      showToast(`Failed to toggle policy ${ruleId}`, 'error');
    }
  };

  const filteredPolicies = policies.filter(p => {
    if (categoryFilter === 'ALL') return true;
    return p.category.toUpperCase() === categoryFilter;
  });

  const enforcedCount = policies.filter(p => p.enforced).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <FileCode2 className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Policy as Code (OPA / Rego)
            </h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 font-semibold">
              {enforcedCount} / {policies.length} Enforced
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Declarative admission control policies enforcing supply chain guardrails across CI/CD, image registries, and production workloads.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-slate-100 dark:bg-slate-900 p-0.5 border border-slate-200 dark:border-slate-800 text-xs">
            <button
              onClick={() => setActiveTab('rules')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                activeTab === 'rules'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Policy Rules ({policies.length})
            </button>
            <button
              onClick={() => {
                setActiveTab('rego');
                if (!regoSource) loadRego();
              }}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'rego'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Rego Source</span>
            </button>
          </div>

          <button
            onClick={loadPolicies}
            disabled={loading}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            title="Refresh policies"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {activeTab === 'rules' ? (
        <>
          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {['ALL', 'VULNERABILITY', 'SECRET', 'LICENSE', 'SBOM', 'PROVENANCE'].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  categoryFilter === cat
                    ? 'bg-emerald-500 text-white shadow-xs'
                    : 'bg-white dark:bg-[#0B0F19] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Policy Cards List */}
          <div className="space-y-3">
            {filteredPolicies.map((rule) => (
              <div
                key={rule.rule_id}
                className={`p-4 rounded-xl border transition-all shadow-2xs ${
                  rule.enforced
                    ? 'bg-white dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    : 'bg-slate-50/50 dark:bg-slate-900/30 border-dashed border-slate-300 dark:border-slate-800 opacity-70'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">
                        {rule.name}
                      </span>
                      <Badge variant={
                        rule.severity === 'critical' ? 'critical' :
                        rule.severity === 'high' ? 'warning' : 'outline'
                      }>
                        {rule.severity.toUpperCase()}
                      </Badge>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 uppercase">
                        {rule.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {rule.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <span className={`text-[11px] font-mono font-semibold block ${
                        rule.enforced ? 'text-emerald-500' : 'text-slate-400'
                      }`}>
                        {rule.enforced ? 'ENFORCING' : 'DISABLED'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {rule.enforced ? 'Fail-Closed' : 'Bypassed'}
                      </span>
                    </div>

                    <button
                      onClick={() => handleToggle(rule.rule_id, rule.enforced)}
                      className={`p-1 rounded-lg transition-colors ${
                        rule.enforced
                          ? 'text-emerald-500 hover:text-emerald-400'
                          : 'text-slate-400 hover:text-slate-300'
                      }`}
                      title={rule.enforced ? 'Click to disable' : 'Click to enforce'}
                    >
                      {rule.enforced ? (
                        <ToggleRight className="w-8 h-8 fill-emerald-500/20" />
                      ) : (
                        <ToggleLeft className="w-8 h-8" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Rego Logic Snippet */}
                {rule.rego_rule && (
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-mono text-[11px] truncate">
                      <Code2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span className="truncate">{rule.rego_rule}</span>
                    </div>

                    {rule.parameters && Object.keys(rule.parameters).length > 0 && (
                      <span className="text-[10px] font-mono bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded text-slate-600 dark:text-slate-400 shrink-0">
                        {JSON.stringify(rule.parameters)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      ) : (
        /* Rego File Viewer Tab */
        <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-mono font-semibold text-slate-200">
                policies/security-gates.rego
              </span>
            </div>
            <button
              onClick={loadRego}
              disabled={regoLoading}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-mono flex items-center gap-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${regoLoading ? 'animate-spin' : ''}`} />
              Reload Rego
            </button>
          </div>

          <pre className="font-mono text-xs text-slate-300 leading-relaxed overflow-x-auto p-2 bg-slate-900/60 rounded-lg">
            {regoSource}
          </pre>
        </div>
      )}
    </div>
  );
}
