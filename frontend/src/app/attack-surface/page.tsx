'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { AttackSurfaceData } from '@/lib/types';
import { 
  Radar, 
  Globe, 
  ShieldAlert, 
  Lock, 
  Network, 
  ExternalLink, 
  Search, 
  RefreshCw, 
  Filter, 
  Server,
  Layers,
  ChevronRight,
  AlertTriangle,
  Radio,
  CheckCircle2
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useApp } from '@/context/AppContext';

export default function AttackSurfacePage() {
  const { showToast } = useApp();
  const [data, setData] = useState<AttackSurfaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [exposureFilter, setExposureFilter] = useState('ALL');
  const [criticalityFilter, setCriticalityFilter] = useState('ALL');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.getAttackSurface();
      setData(res);
    } catch (e) {
      console.error(e);
      showToast('Failed to load attack surface inventory', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredAssets = (data?.assets || []).filter((asset) => {
    const isPublic = asset.is_public ?? (asset.exposure || '').toLowerCase().includes('public');
    const matchesSearch = 
      asset.name.toLowerCase().includes(search.toLowerCase()) ||
      asset.endpoint.toLowerCase().includes(search.toLowerCase()) ||
      String(asset.port).includes(search);
    
    const matchesExposure = 
      exposureFilter === 'ALL' ||
      (exposureFilter === 'PUBLIC' && isPublic) ||
      (exposureFilter === 'INTERNAL' && !isPublic);

    const matchesCriticality =
      criticalityFilter === 'ALL' ||
      asset.criticality.toUpperCase().includes(criticalityFilter);

    return matchesSearch && matchesExposure && matchesCriticality;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <Radar className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Attack Surface Explorer
            </h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
              Perimeter Intelligence
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Real-time mapping of ingress entrypoints, exposed microservice ports, network topologies, and vulnerability blast radius.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors shadow-2xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Perimeter
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[11px] font-medium uppercase tracking-wider">Tracked Assets</span>
            <Server className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {data?.summary.total_assets ?? '—'}
            </span>
            <span className="text-[10px] text-slate-400">nodes</span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[11px] font-medium uppercase tracking-wider">Public / Ingress</span>
            <Globe className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-amber-500">
              {data?.summary.public_assets ?? data?.summary.public_facing ?? 0}
            </span>
            <span className="text-[10px] text-amber-500/80">Internet exposed</span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[11px] font-medium uppercase tracking-wider">Internal VPC</span>
            <Lock className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {data?.summary.internal_assets ?? data?.summary.internal_mesh ?? 0}
            </span>
            <span className="text-[10px] text-slate-400">Isolated VPC</span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[11px] font-medium uppercase tracking-wider">Active Ports</span>
            <Network className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {data?.summary.total_exposed_ports ?? data?.summary.total_endpoints ?? 0}
            </span>
            <span className="text-[10px] text-slate-400">Bound listeners</span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[11px] font-medium uppercase tracking-wider">High Blast Radius</span>
            <ShieldAlert className="w-4 h-4 text-red-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-red-500">
              {data?.summary.high_criticality_assets ?? data?.summary.tier1_critical_assets ?? 0}
            </span>
            <span className="text-[10px] text-red-500/80">Tier 1 mission critical</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search assets, endpoints, or port numbers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500 font-mono"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px]">
            <button
              onClick={() => setExposureFilter('ALL')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                exposureFilter === 'ALL'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Exposure
            </button>
            <button
              onClick={() => setExposureFilter('PUBLIC')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                exposureFilter === 'PUBLIC'
                  ? 'bg-amber-500/20 text-amber-500 dark:text-amber-400 font-semibold shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Public Only
            </button>
            <button
              onClick={() => setExposureFilter('INTERNAL')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                exposureFilter === 'INTERNAL'
                  ? 'bg-cyan-500/20 text-cyan-500 dark:text-cyan-400 font-semibold shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Internal Only
            </button>
          </div>

          <select
            value={criticalityFilter}
            onChange={(e) => setCriticalityFilter(e.target.value)}
            className="text-xs bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:border-emerald-500 font-medium"
          >
            <option value="ALL">All Criticalities</option>
            <option value="CRITICAL">Critical Tier 1</option>
            <option value="HIGH">High Tier 2</option>
            <option value="MEDIUM">Medium Tier 3</option>
            <option value="LOW">Low Tier 4</option>
          </select>
        </div>
      </div>

      {/* Asset Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredAssets.map((asset) => {
          const isPublic = asset.is_public ?? (asset.exposure || '').toLowerCase().includes('public');
          const critCount = asset.critical_vulnerabilities ?? asset.vulnerabilities?.critical ?? 0;
          const totalVulns = asset.total_vulnerabilities ?? asset.vulnerabilities?.total ?? 0;

          return (
            <div
              key={asset.id}
              className="group p-4 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all shadow-2xs flex flex-col justify-between"
            >
              <div>
                {/* Asset Header */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                        {asset.name}
                      </span>
                      <Badge variant={isPublic ? 'warning' : 'outline'}>
                        {isPublic ? 'Public' : 'Internal'}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5 flex items-center gap-1.5">
                      <span>{asset.environment}</span>
                      <span>•</span>
                      <span className="uppercase text-slate-500 font-medium">{asset.criticality}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                      Risk {asset.risk_score}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">/ 100</div>
                  </div>
                </div>

                {/* Endpoint Details */}
                <div className="space-y-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800/80 text-xs mb-4">
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span className="text-[10px] uppercase font-mono tracking-wider">Ingress Endpoint</span>
                    <span className="font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                      {asset.endpoint}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span className="text-[10px] uppercase font-mono tracking-wider">Port & Protocol</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {asset.port}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-800 font-mono text-slate-600 dark:text-slate-400">
                        {asset.protocol}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span className="text-[10px] uppercase font-mono tracking-wider">Topology Scope</span>
                    <span className="text-[11px] font-mono text-slate-700 dark:text-slate-300">
                      {asset.exposure}
                    </span>
                  </div>
                </div>

                {/* Security Posture Stats */}
                <div className="grid grid-cols-3 gap-2 py-2 border-t border-slate-100 dark:border-slate-800/60 text-center">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-mono">Tech Stack</div>
                    <div className="text-xs font-bold font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                      {asset.technologies_count} pkgs
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-mono">Critical CVEs</div>
                    <div className={`text-xs font-bold font-mono mt-0.5 ${critCount > 0 ? 'text-red-500' : 'text-slate-400'}`}>
                      {critCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-mono">Total CVEs</div>
                    <div className={`text-xs font-bold font-mono mt-0.5 ${totalVulns > 0 ? 'text-amber-500' : 'text-slate-400'}`}>
                      {totalVulns}
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Footer */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/60 mt-2">
                <Link
                  href={`/applications/${asset.id}`}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors group-hover:text-emerald-500"
                >
                  <span>Inspect Asset Topology</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {filteredAssets.length === 0 && !loading && (
        <div className="p-8 text-center rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
          <Radar className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-50" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">No assets matched your perimeter filter</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Try resetting the exposure or criticality filter.</p>
        </div>
      )}
    </div>
  );
}
