'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { api } from '@/lib/api';
import { Application, DashboardStats } from '@/lib/types';
import { mockDashboardStats, mockApplications, mockRemediations } from '@/lib/mock-data';
import { useApp } from '@/context/AppContext';
import { 
  ShieldAlert, 
  AppWindow, 
  Wrench, 
  Activity, 
  TrendingDown, 
  TrendingUp, 
  ArrowUpRight, 
  Play, 
  CheckCircle2, 
  ChevronRight, 
  ExternalLink, 
  Flame, 
  Network, 
  SlidersHorizontal, 
  Cloud, 
  ShieldCheck, 
  Sparkles, 
  Layers, 
  Terminal, 
  Filter, 
  RefreshCw 
} from 'lucide-react';
import { VulnerabilityTrendChart } from '@/components/dashboard/VulnerabilityTrendChart';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { BlastRadiusVisualizer } from '@/components/dashboard/BlastRadiusVisualizer';
import { AIRemediationDrawer, AIRemediationData } from '@/components/remediation/AIRemediationDrawer';
import { Badge } from '@/components/ui/Badge';
import Link from 'next/link';

export default function Dashboard() {
  const { showToast } = useApp();
  const [quickScanTriggered, setQuickScanTriggered] = useState(false);
  const [activeRiskTab, setActiveRiskTab] = useState<'ranking' | 'blast-radius'>('ranking');
  
  // Live Telemetry States
  const [stats, setStats] = useState<DashboardStats>(mockDashboardStats);
  const [apps, setApps] = useState<Application[]>(mockApplications);
  const [loading, setLoading] = useState(true);

  // Global Filter Bar states
  const [envFilter, setEnvFilter] = useState<string>('ALL');
  const [cloudFilter, setCloudFilter] = useState<string>('ALL');
  const [complianceFilter, setComplianceFilter] = useState<string>('ALL');

  // AI Remediation Drawer state
  const [remediationDrawerOpen, setRemediationDrawerOpen] = useState(false);
  const [activeRemediationData, setActiveRemediationData] = useState<AIRemediationData | null>(null);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [overviewData, appsData] = await Promise.all([
        api.getDashboardOverview(),
        api.getApplications(),
      ]);
      setStats(overviewData);
      setApps(appsData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleQuickScan = async () => {
    setQuickScanTriggered(true);
    showToast('Dispatching rapid security scan across all applications...', 'info');
    try {
      await api.triggerAllScans();
      showToast('✓ Rapid multi-vector scans completed for all active workloads', 'success');
      loadDashboardData();
    } catch {
      showToast('Scan execution failed', 'error');
    } finally {
      setQuickScanTriggered(false);
    }
  };

  const handleOpenRemediation = (data: AIRemediationData) => {
    setActiveRemediationData(data);
    setRemediationDrawerOpen(true);
  };

  const handleOpenDefaultRemediation = () => {
    const first = mockRemediations[0];
    setActiveRemediationData({
      cveId: first.cve,
      app: first.app,
      component: first.componentName,
      currentVersion: first.currentVersion,
      recommendedVersion: first.recommendedVersion,
      manifestFile: first.manifestFile,
      breakingRiskScore: first.breakingRiskScore,
      epss: 0.942,
      cisaKev: true,
      diffSnippet: first.diffSnippet,
      aiExplanation: first.aiExplanation
    });
    setRemediationDrawerOpen(true);
  };

  // Helper for technology indicators
  const getTechColor = (lang: string) => {
    switch ((lang || '').toLowerCase()) {
      case 'python': return 'text-blue-600 bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900';
      case 'go': return 'text-cyan-700 bg-cyan-50 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-900';
      case 'typescript': return 'text-sky-700 bg-sky-50 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900';
      case 'javascript': return 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900';
      case 'java': return 'text-red-700 bg-red-50 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900';
      case 'node.js': return 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900';
      default: return 'text-slate-700 bg-slate-50 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    }
  };

  // Filtered applications based on global filters
  const filteredApps = useMemo(() => {
    return apps.filter(app => {
      if (envFilter !== 'ALL' && (app.environment || '').toUpperCase() !== envFilter) return false;
      if (cloudFilter !== 'ALL' && app.cloudProvider !== cloudFilter) return false;
      if (complianceFilter !== 'ALL' && !app.compliance?.includes(complianceFilter)) return false;
      return true;
    });
  }, [apps, envFilter, cloudFilter, complianceFilter]);

  return (
    <div className="space-y-6">
      {/* AI Remediation Sandbox Drawer Modal */}
      <AIRemediationDrawer
        isOpen={remediationDrawerOpen}
        data={activeRemediationData}
        onClose={() => setRemediationDrawerOpen(false)}
      />

      {/* Top Header & Global Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-1">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Security Command Center
            </h1>
            <Badge variant="success" size="xs" dot>
              Continuous Monitor Active
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time supply chain visibility, SBOM drift detection, and automated remediation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadDashboardData}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-50"
            title="Refresh Metrics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleQuickScan}
            disabled={quickScanTriggered}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-2xs transition-colors disabled:opacity-60"
          >
            <Play className={`w-3.5 h-3.5 fill-current ${quickScanTriggered ? 'animate-spin' : ''}`} />
            {quickScanTriggered ? 'Scanning Fleet...' : 'Quick Security Scan'}
          </button>
        </div>
      </div>

      {/* Interactive Feature 4: Global AppSec Filter Bar */}
      <div className="p-3 bg-white dark:bg-slate-900/90 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-slate-400 font-medium">
            <Filter className="w-3.5 h-3.5" />
            <span>Target Context:</span>
          </div>

          {/* Environment Filter */}
          <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
            {['ALL', 'PROD', 'STAGING', 'DEV'].map((env) => (
              <button
                key={env}
                onClick={() => setEnvFilter(env)}
                className={`px-2.5 py-1 rounded-md transition-all font-medium ${
                  envFilter === env
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {env}
              </button>
            ))}
          </div>

          {/* Cloud Provider Filter */}
          <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
            {['ALL', 'AWS', 'GCP', 'Azure'].map((cloud) => (
              <button
                key={cloud}
                onClick={() => setCloudFilter(cloud)}
                className={`px-2.5 py-1 rounded-md transition-all font-medium ${
                  cloudFilter === cloud
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cloud === 'ALL' ? 'All Clouds' : cloud}
              </button>
            ))}
          </div>

          {/* Compliance Frameworks */}
          <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
            {['ALL', 'SOC 2', 'ISO 27001', 'FedRAMP'].map((comp) => (
              <button
                key={comp}
                onClick={() => setComplianceFilter(comp)}
                className={`px-2.5 py-1 rounded-md transition-all font-medium ${
                  complianceFilter === comp
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {comp === 'ALL' ? 'All Frameworks' : comp}
              </button>
            ))}
          </div>
        </div>

        {/* Live Attack Surface / EPSS Summary Beacon */}
        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-bold">
            <Flame className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
            {stats.cisaKevActive ?? stats.cisa_kev_active ?? 6} CISA KEV Exploited
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-900 text-orange-700 dark:text-orange-300 font-bold">
            {stats.highEpssCount ?? stats.high_epss_count ?? 14} High EPSS &gt; 80%
          </span>
        </div>
      </div>

      {/* Actionable KPIs Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Monitored Applications */}
        <div className="dashboard-card p-5 rounded-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Monitored Apps
            </span>
            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <AppWindow className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="stat-metric-value">
              {stats.totalApps ?? stats.total_apps ?? apps.length}
            </span>
            <span className="subtext-muted">services</span>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded text-[11px]">
              <TrendingUp className="w-3 h-3 mr-0.5" /> +{apps.length} active
            </span>
            <span className="subtext-muted">workloads</span>
          </div>
        </div>

        {/* KPI 2: Active Vulnerabilities + EPSS Exploitability Radar */}
        <div className="dashboard-card p-5 rounded-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Active CVEs
            </span>
            <div className="p-2 rounded-lg bg-red-50 dark:bg-rose-950/60 text-red-600 dark:text-rose-400">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="stat-metric-value">
              {stats.activeVulnerabilities ?? stats.active_vulnerabilities ?? 10}
            </span>
            <Badge variant="critical" size="xs">
              {stats.criticalVulnerabilities ?? stats.critical_vulnerabilities ?? 2} Critical
            </Badge>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded text-[11px] font-mono">
              <Flame className="w-3 h-3 mr-0.5 fill-current" /> EPSS &gt; 90%
            </span>
            <span className="subtext-muted">Weaponized Threat Feeds</span>
          </div>
        </div>

        {/* KPI 3: Pending Fixes + One-Click Sandbox Trigger */}
        <div className="dashboard-card p-5 rounded-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Pending Fixes
            </span>
            <div className="p-2 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400">
              <Wrench className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="stat-metric-value">
              {stats.openRemediations ?? stats.open_remediations ?? 5}
            </span>
            <button
              onClick={handleOpenDefaultRemediation}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold font-sans flex items-center gap-0.5"
            >
              <span>AI Sandbox</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded text-[11px] font-mono">
              5.2d MTTR
            </span>
            <span className="subtext-muted">Auto-PR verified</span>
          </div>
        </div>

        {/* KPI 4: Overall Risk Score */}
        <div className="dashboard-card p-5 rounded-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Risk Posture Index
            </span>
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="stat-metric-value text-amber-600 dark:text-amber-400">
              {stats.overallRiskScore ?? stats.overall_risk_score ?? 68}
            </span>
            <span className="subtext-muted font-mono">/ 100</span>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded text-[11px]">
              <TrendingDown className="w-3 h-3 mr-0.5" /> -4.1 pts
            </span>
            <span className="subtext-muted">continuous improvement</span>
          </div>
        </div>
      </div>

      {/* Main Charts & Incident Feed Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Trend Chart (2 Cols) */}
        <div className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader>
              <div>
                <CardTitle>Vulnerability Lifecycle Trend</CardTitle>
                <CardDescription>
                  30-day continuous tracking across severity categories
                </CardDescription>
              </div>
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300">
                <button className="px-2 py-0.5 rounded bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-semibold">
                  30 Days
                </button>
                <button className="px-2 py-0.5 rounded hover:text-slate-900 dark:hover:text-white">
                  90 Days
                </button>
              </div>
            </CardHeader>
            <CardContent>
              <VulnerabilityTrendChart />
            </CardContent>
          </Card>
        </div>

        {/* Security Incident Feed (1 Col) */}
        <div className="lg:col-span-1">
          <Card className="h-full flex flex-col">
            <CardHeader>
              <div>
                <CardTitle>Security Incident Feed</CardTitle>
                <CardDescription>
                  Live events with quick triage and sandbox patching
                </CardDescription>
              </div>
              <Link
                href="/scans"
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium inline-flex items-center gap-0.5"
              >
                All events
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto">
              <RecentActivity onOpenRemediation={handleOpenRemediation} />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Interactive Feature: Top Risky Applications & Dependency Blast Radius Visualizer */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-4 w-full">
            <div>
              <CardTitle>Supply-Chain Risk & Blast Radius Visualizer</CardTitle>
              <CardDescription>
                Inspect single-service risk scores or analyze cascading multi-service exploit blast radius
              </CardDescription>
            </div>

            {/* Tab Toggle: Risk Ranking vs Blast Radius */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
              <button
                onClick={() => setActiveRiskTab('ranking')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all font-semibold ${
                  activeRiskTab === 'ranking'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-blue-500" />
                <span>Risk Ranking</span>
              </button>

              <button
                onClick={() => setActiveRiskTab('blast-radius')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all font-semibold ${
                  activeRiskTab === 'blast-radius'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Network className="w-3.5 h-3.5 text-rose-500" />
                <span>Dependency Blast Radius</span>
                <span className="text-[10px] px-1 py-0.2 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold border border-rose-200 dark:border-rose-900">
                  New
                </span>
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {activeRiskTab === 'ranking' ? (
            /* Dense Rank-Ordered List */
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredApps
                .sort((a, b) => (b.riskScore || 0) - (a.riskScore || 0))
                .map((app, rank) => {
                  const score = app.riskScore || 0;
                  const isHigh = score >= 75;
                  const isMed = score >= 50 && score < 75;
                  const counts = app.vulnCount || { critical: 0, high: 0, medium: 0, low: 0 };

                  return (
                    <div
                      key={app.id}
                      className="py-3 px-2 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 rounded-lg transition-colors flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-[220px]">
                        <span className="w-5 text-center font-mono text-xs font-bold text-slate-400">
                          #{rank + 1}
                        </span>

                        <span
                          className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded border uppercase ${getTechColor(
                            app.language
                          )}`}
                        >
                          {app.language}
                        </span>

                        <div>
                          <Link
                            href={`/applications/${app.id}`}
                            className="font-semibold text-xs text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5"
                          >
                            {app.name}
                            <ExternalLink className="w-3 h-3 text-slate-400" />
                          </Link>
                          <div className="flex items-center gap-2 mt-0.5">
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
                              {app.environment}
                            </Badge>
                            <span className="text-[10px] font-mono text-slate-400">
                              {app.cloudProvider || 'AWS'}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              {counts.critical} Crit / {counts.high} High
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Visual Risk Bar */}
                      <div className="flex items-center gap-4 flex-1 max-w-sm">
                        <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isHigh ? 'bg-rose-500' : isMed ? 'bg-amber-500' : 'bg-blue-500'
                            }`}
                            style={{ width: `${score}%` }}
                          />
                        </div>
                        <span
                          className={`font-mono text-xs font-bold w-12 text-right ${
                            isHigh ? 'text-rose-600 dark:text-rose-400' : isMed ? 'text-amber-600 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {score}/100
                        </span>
                      </div>

                      <div>
                        <Link
                          href={`/applications/${app.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 transition-colors"
                        >
                          Inspect
                        </Link>
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            /* Interactive Blast Radius Visualizer */
            <BlastRadiusVisualizer onOpenRemediation={handleOpenRemediation} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
