'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { IntegrationItem } from '@/lib/types';
import { 
  Puzzle, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  RefreshCw, 
  Settings2, 
  ExternalLink, 
  Terminal, 
  ShieldCheck, 
  GitBranch, 
  Container, 
  Activity, 
  Bell, 
  CheckSquare, 
  Lock,
  X
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useApp } from '@/context/AppContext';

export default function IntegrationsPage() {
  const { showToast } = useApp();
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [testingName, setTestingName] = useState<string | null>(null);

  // Modal state
  const [selectedIntegration, setSelectedIntegration] = useState<IntegrationItem | null>(null);
  const [configUrl, setConfigUrl] = useState('');
  const [configToken, setConfigToken] = useState('');
  const [saving, setSaving] = useState(false);

  const loadIntegrations = async () => {
    setLoading(true);
    try {
      const data = await api.getIntegrations();
      setIntegrations(data);
    } catch (e) {
      console.error(e);
      showToast('Failed to load integrations marketplace', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIntegrations();
  }, []);

  const handleTest = async (name: string) => {
    setTestingName(name);
    try {
      const res = await api.testIntegration(name);
      if (res.status === 'connected') {
        showToast(`✓ ${res.title || name}: ${res.message}`, 'success');
      } else {
        showToast(`⚠️ ${res.title || name}: ${res.message}`, 'warning');
      }
      await loadIntegrations();
    } catch (e) {
      showToast(`Failed to test connection for ${name}`, 'error');
    } finally {
      setTestingName(null);
    }
  };

  const handleOpenConfig = (item: IntegrationItem) => {
    setSelectedIntegration(item);
    setConfigUrl(item.api_url || '');
    setConfigToken('');
  };

  const handleSaveConfig = async () => {
    if (!selectedIntegration) return;
    setSaving(true);
    try {
      await api.configureIntegration(selectedIntegration.name, {
        api_url: configUrl,
        api_token: configToken || undefined
      });
      showToast(`✓ Configured ${selectedIntegration.title}`, 'success');
      setSelectedIntegration(null);
      await loadIntegrations();
    } catch (e) {
      showToast(`Failed to configure ${selectedIntegration.title}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = integrations.filter(item => {
    if (categoryFilter === 'ALL') return true;
    return item.category.toUpperCase() === categoryFilter;
  });

  const connectedCount = integrations.filter(i => i.status === 'connected').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <Puzzle className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Enterprise Integrations Marketplace
            </h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 font-semibold">
              {connectedCount} Active Connectors
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Connect CI/CD pipelines, container registries, scanning engines, and notification dispatchers to SecureBuild.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadIntegrations}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors shadow-2xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Status
          </button>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['ALL', 'SOURCE_CONTROL', 'CI_CD', 'SCANNER', 'POLICY', 'CONTAINER', 'ISSUE_TRACKING', 'NOTIFICATIONS'].map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              categoryFilter === cat
                ? 'bg-emerald-500 text-white shadow-xs'
                : 'bg-white dark:bg-[#0B0F19] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {cat.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Grid of Integration Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => (
          <div
            key={item.name}
            className="p-4 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all shadow-2xs flex flex-col justify-between"
          >
            <div>
              {/* Card Header */}
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <span className="text-[10px] font-mono uppercase text-slate-500 tracking-wider">
                    {item.category.replace('_', ' ')}
                  </span>
                </div>

                <Badge variant={
                  item.status === 'connected' ? 'success' :
                  item.status === 'error' ? 'critical' : 'outline'
                }>
                  <span className="flex items-center gap-1">
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      item.status === 'connected' ? 'bg-emerald-500' :
                      item.status === 'error' ? 'bg-red-500' : 'bg-slate-400'
                    }`} />
                    <span>{item.status.toUpperCase()}</span>
                  </span>
                </Badge>
              </div>

              {/* Description */}
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 line-clamp-2">
                {item.description}
              </p>
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
              <button
                onClick={() => handleTest(item.name)}
                disabled={testingName === item.name}
                className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${testingName === item.name ? 'animate-spin' : ''}`} />
                <span>Test Link</span>
              </button>

              <button
                onClick={() => handleOpenConfig(item)}
                className="py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-medium flex items-center gap-1 transition-colors"
                title="Configure parameters"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Config</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Configuration Modal */}
      {selectedIntegration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="w-full max-w-md bg-white dark:bg-[#0B0F19] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-emerald-500" />
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                  Configure {selectedIntegration.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedIntegration(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  API Endpoint / Host URL
                </label>
                <input
                  type="text"
                  placeholder="https://api.github.com or host path"
                  value={configUrl}
                  onChange={(e) => setConfigUrl(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white font-mono focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Access Token / Secret Key
                </label>
                <input
                  type="password"
                  placeholder="Enter API token or credentials"
                  value={configToken}
                  onChange={(e) => setConfigToken(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white font-mono focus:outline-hidden focus:border-emerald-500"
                />
                <span className="text-[10px] text-slate-400 mt-1 block font-mono">
                  Stored securely using encrypted vault references.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setSelectedIntegration(null)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveConfig}
                disabled={saving}
                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-emerald-500 hover:bg-emerald-600 text-white transition-colors disabled:opacity-50 shadow-xs"
              >
                {saving ? 'Saving...' : 'Save Configuration'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
