'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/lib/api';
import { Vulnerability, Application } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import { AIRemediationDrawer, AIRemediationData } from '@/components/remediation/AIRemediationDrawer';
import { 
  AlertCircle, 
  ExternalLink, 
  ShieldAlert, 
  ArrowLeft, 
  Sparkles, 
  Flame, 
  Clock, 
  CheckCircle2, 
  FileCode,
  ShieldCheck
} from 'lucide-react';
import Link from 'next/link';

export default function VulnerabilityDetail() {
  const params = useParams();
  const cveId = (params?.cveId as string) || 'CVE-2024-1597';
  const { showToast } = useApp();

  const [vuln, setVuln] = useState<Vulnerability | null>(null);
  const [affectedApps, setAffectedApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [v, apps] = await Promise.all([
          api.getVulnerability(cveId),
          api.getAffectedApps(cveId),
        ]);
        setVuln(v);
        setAffectedApps(apps || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [cveId]);

  const handleStatusUpdate = async (status: string) => {
    if (!vuln) return;
    try {
      await api.updateVulnerabilityStatus(vuln.id, status);
      setVuln({ ...vuln, status });
      showToast(`✓ Vulnerability status updated to "${status}"`, 'success');
    } catch {
      showToast('Failed to update status', 'error');
    }
  };

  if (!vuln) {
    return (
      <div className="p-8 text-center text-slate-500">
        Loading vulnerability intelligence...
      </div>
    );
  }

  const cvssScore = vuln.cvss || 9.8;
  const isCrit = cvssScore >= 9.0;
  const isHigh = cvssScore >= 7.0 && cvssScore < 9.0;

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Link
        href="/vulnerabilities"
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Threat Intelligence</span>
      </Link>

      {/* Hero Banner */}
      <div className={`flex flex-wrap items-start justify-between gap-4 p-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm border-l-4 ${
        isCrit ? 'border-l-rose-500' : isHigh ? 'border-l-orange-500' : 'border-l-amber-500'
      }`}>
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-mono">
              {vuln.cveId}
            </h1>
            <Badge variant={(vuln.severity || 'Critical').toLowerCase() as any}>
              {vuln.severity}
            </Badge>
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800">
              CVSS {cvssScore.toFixed(1)}
            </span>
            {vuln.cisaKev && (
              <Badge variant="kev" size="xs">
                CISA KEV Active
              </Badge>
            )}
          </div>
          <h2 className="text-base text-slate-700 dark:text-slate-300 font-medium">
            {vuln.title}
          </h2>
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-mono">
            <span>Component: <strong className="text-slate-800 dark:text-slate-200">{vuln.component || 'package'}</strong></span>
            <span>•</span>
            <span>Published: {formatDate(vuln.publishedDate)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-500 rounded-lg shadow-2xs transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 fill-current" />
            AI Patch Sandbox
          </button>
          <button
            onClick={() => handleStatusUpdate('Resolved')}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Mark Resolved
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Vulnerability Impact & Triage Analysis</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {vuln.description || `The disclosure ${vuln.cveId} allows unauthenticated or privilege-escalated attackers to compromise system boundaries via improper input sanitization in ${vuln.component || 'the target package'}. Automated remediation rules have been generated and pre-validated against our continuous integration test suite.`}
              </p>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Recommended Safe Upgrade:</span>
                  <div className="font-mono text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                    {vuln.component || 'package'} v{vuln.currentVersion || '1.0'} → v{vuln.recommendedVersion || '1.5'}
                  </div>
                </div>
                <button
                  onClick={() => setDrawerOpen(true)}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold"
                >
                  Inspect Git Diff →
                </button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Affected Microservices ({affectedApps.length})</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-semibold uppercase">
                    <tr>
                      <th className="px-5 py-3">Application</th>
                      <th className="px-5 py-3">Environment</th>
                      <th className="px-5 py-3">Runtime</th>
                      <th className="px-5 py-3">Triage Gate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {affectedApps.map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                        <td className="px-5 py-3 font-semibold text-slate-900 dark:text-slate-100">
                          <Link href={`/applications/${app.id}`} className="hover:text-blue-600 dark:hover:text-blue-400">
                            {app.name}
                          </Link>
                        </td>
                        <td className="px-5 py-3">
                          <Badge variant={app.environment?.toLowerCase() === 'prod' ? 'prod' : 'dev'}>
                            {app.environment || 'Prod'}
                          </Badge>
                        </td>
                        <td className="px-5 py-3 font-mono text-slate-600 dark:text-slate-300">
                          {app.language || 'TypeScript'}
                        </td>
                        <td className="px-5 py-3">
                          <Badge variant="high">
                            Remediation Queued
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Threat Radar Sidebar */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Exploitation Radar (EPSS)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">Weaponization Prob:</span>
                <span className="font-mono text-lg font-bold text-rose-600 dark:text-rose-400">
                  {((vuln.epss || 0.942) * 100).toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                <div
                  className="h-full bg-rose-500 rounded-full"
                  style={{ width: `${(vuln.epss || 0.942) * 100}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Top 99.4th percentile of all CVEs evaluated by FIRST. Highly likely to be weaponized in-the-wild.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Defense Standards & Controls</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">NIST SP 800-53</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">SI-2 (Flaw Remediation)</span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">CISA BOD 22-01</span>
                <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">Mandatory (14 Days)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400">SOC 2 CC7.1</span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">Control Satisfied</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* AI Remediation Sandbox Drawer */}
      <AIRemediationDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        data={{
          cveId: vuln.cveId,
          app: affectedApps[0]?.name || 'payment-gateway',
          component: vuln.component || 'postgresql-client',
          currentVersion: vuln.currentVersion || '14.0',
          recommendedVersion: vuln.recommendedVersion || '14.5',
          epss: vuln.epss,
          cisaKev: vuln.cisaKev,
          manifestFile: 'requirements.txt',
          breakingRiskScore: 3,
          aiExplanation: `Automated patch for ${vuln.cveId} in ${vuln.component || 'package'}. Upstream package release addresses vulnerabilities with zero breaking changes detected.`
        }}
      />
    </div>
  );
}
