'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Application } from '@/lib/types';
import { 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Terminal, 
  Copy, 
  Play, 
  RefreshCw, 
  Layers, 
  FileCode2, 
  Sliders,
  Code2,
  ExternalLink
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useApp } from '@/context/AppContext';

export default function SecurityGatesPage() {
  const { showToast } = useApp();
  const [apps, setApps] = useState<Application[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string>('');
  const [selectedEnv, setSelectedEnv] = useState<'dev' | 'staging' | 'prod'>('prod');
  const [evaluating, setEvaluating] = useState(false);
  const [evalResult, setEvalResult] = useState<any | null>(null);

  // Manual simulation state
  const [critCount, setCritCount] = useState(0);
  const [highCount, setHighCount] = useState(2);
  const [medCount, setMedCount] = useState(5);
  const [secretsCount, setSecretsCount] = useState(0);
  const [hasAgpl, setHasAgpl] = useState(false);

  useEffect(() => {
    api.getApplications().then((data) => {
      setApps(data);
      if (data.length > 0) {
        setSelectedAppId(data[0].id);
      }
    }).catch(console.error);
  }, []);

  const handleEvaluateApp = async () => {
    if (!selectedAppId) return;
    setEvaluating(true);
    try {
      const res = await api.evaluateGate(selectedAppId);
      setEvalResult(res);
      if (res.allowed) {
        showToast(`Gate PASSED for ${res.summary?.application_name || 'application'}`, 'success');
      } else {
        showToast(`Gate BLOCKED: ${res.violations?.length || 0} policy violations detected`, 'error');
      }
    } catch (e: any) {
      showToast('Gate evaluation request failed', 'error');
    } finally {
      setEvaluating(false);
    }
  };

  const handleSimulateCustom = async () => {
    setEvaluating(true);
    try {
      const licenses = hasAgpl ? ['AGPL-3.0', 'MIT'] : ['MIT', 'Apache-2.0'];
      const secrets = secretsCount > 0 ? Array(secretsCount).fill('AWS_KEY_DETECTED') : [];
      
      const res = await api.evaluateGateRaw({
        vulnerabilities: {
          critical: critCount,
          high: highCount,
          medium: medCount
        },
        secrets,
        licenses,
        environment: selectedEnv
      });
      
      setEvalResult({
        gate_status: res.gate_status,
        allowed: res.allow,
        violations: res.violations,
        summary: {
          critical: critCount,
          high: highCount,
          application_name: 'Simulation Target',
          environment: selectedEnv
        }
      });

      if (res.allow) {
        showToast('Simulated Gate Passed', 'success');
      } else {
        showToast('Simulated Gate Blocked', 'error');
      }
    } catch (e) {
      showToast('Simulation failed', 'error');
    } finally {
      setEvaluating(false);
    }
  };

  const copySnippet = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast('Copied CI/CD snippet to clipboard', 'info');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Security Gate Enforcement
            </h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-red-500/10 text-red-500 border border-red-500/20 font-semibold">
              FAIL-CLOSED ACTIVE
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Deterministic CI/CD deployment blockers evaluating Open Policy Agent (OPA) Rego guardrails before binary promotion.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="mint">OPA v0.62.0 Engine</Badge>
          <Badge variant="cyan">Strict Mode</Badge>
        </div>
      </div>

      {/* Main Grid: Interactive Evaluator + Gate Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Live Gate Evaluator */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-emerald-500" />
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Gate Evaluation Console
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">Live API</span>
            </div>

            {/* Target App Selector */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Target Application
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedAppId}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                  className="flex-1 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg px-3 py-2 font-mono focus:outline-hidden focus:border-emerald-500"
                >
                  {apps.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.name} ({app.environment})
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleEvaluateApp}
                  disabled={evaluating || !selectedAppId}
                  className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-medium text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 shadow-xs"
                >
                  <Play className={`w-3.5 h-3.5 fill-current ${evaluating ? 'animate-spin' : ''}`} />
                  Evaluate
                </button>
              </div>
            </div>

            {/* Manual Simulation Controls */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
              <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                Synthetic Stress Simulator
              </span>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-slate-500 uppercase">Critical CVEs</label>
                  <input
                    type="number"
                    min="0"
                    value={critCount}
                    onChange={(e) => setCritCount(Number(e.target.value))}
                    className="w-full mt-1 px-2.5 py-1 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-slate-500 uppercase">High CVEs</label>
                  <input
                    type="number"
                    min="0"
                    value={highCount}
                    onChange={(e) => setHighCount(Number(e.target.value))}
                    className="w-full mt-1 px-2.5 py-1 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-slate-500 uppercase">Hardcoded Secrets</label>
                  <input
                    type="number"
                    min="0"
                    value={secretsCount}
                    onChange={(e) => setSecretsCount(Number(e.target.value))}
                    className="w-full mt-1 px-2.5 py-1 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={hasAgpl}
                    onChange={(e) => setHasAgpl(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-500 focus:ring-emerald-500"
                  />
                  <span>Inject Prohibited AGPL-3.0 License</span>
                </label>

                <div className="flex items-center gap-1 text-xs">
                  {(['dev', 'staging', 'prod'] as const).map((env) => (
                    <button
                      key={env}
                      type="button"
                      onClick={() => setSelectedEnv(env)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase ${
                        selectedEnv === env
                          ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/30'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {env}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleSimulateCustom}
                disabled={evaluating}
                className="w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Sliders className="w-3.5 h-3.5" />
                Simulate Policy Gate
              </button>
            </div>
          </div>

          {/* Gate Decision Display */}
          {evalResult && (
            <div className={`p-4 rounded-xl border shadow-sm transition-all animate-fadeIn ${
              evalResult.allowed
                ? 'bg-emerald-500/5 border-emerald-500/30 text-emerald-400'
                : 'bg-red-500/5 border-red-500/30 text-red-400'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  {evalResult.allowed ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
                  ) : (
                    <XCircle className="w-6 h-6 text-red-500 shrink-0" />
                  )}
                  <div>
                    <div className="text-base font-bold tracking-tight">
                      GATE DECISION: {evalResult.gate_status || (evalResult.allowed ? 'PASS' : 'FAIL')}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      Exit Code: {evalResult.allowed ? '0 (Proceed)' : '1 (Pipeline Blocked)'}
                    </div>
                  </div>
                </div>

                <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                  evalResult.allowed 
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}>
                  {evalResult.allowed ? 'PROCEED' : 'REJECT'}
                </span>
              </div>

              {evalResult.violations && evalResult.violations.length > 0 && (
                <div className="mt-3 pt-3 border-t border-red-500/20 space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-red-400 font-bold block">
                    Policy Violations ({evalResult.violations.length})
                  </span>
                  {evalResult.violations.map((v: string, idx: number) => (
                    <div key={idx} className="flex items-start gap-1.5 text-xs font-mono text-red-300">
                      <span className="text-red-500 font-bold">•</span>
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Policies Matrix & CI/CD Guardrails */}
        <div className="lg:col-span-7 space-y-4">
          {/* Active Policies Table */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-emerald-500" />
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Active Guardrail Policies
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">policies/security-gates.rego</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Zero Critical Vulnerabilities</span>
                    <Badge variant="critical">CRITICAL</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                    threshold: count(critical) == 0
                  </p>
                </div>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-red-500/10 text-red-500 font-bold">
                  BLOCKING
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>High Severity Tolerance Limit</span>
                    <Badge variant="warning">HIGH</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                    threshold: count(high) &lt;= 5
                  </p>
                </div>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-red-500/10 text-red-500 font-bold">
                  BLOCKING
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Zero Hardcoded Secrets in Git</span>
                    <Badge variant="critical">SECRETS</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                    threshold: count(gitleaks_findings) == 0
                  </p>
                </div>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-red-500/10 text-red-500 font-bold">
                  BLOCKING
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Copyleft License Prohibition</span>
                    <Badge variant="cyan">COMPLIANCE</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                    denylist: [AGPL-3.0, GPL-3.0 in prod]
                  </p>
                </div>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-red-500/10 text-red-500 font-bold">
                  BLOCKING
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>CycloneDX SBOM Attestation Required</span>
                    <Badge variant="outline">SUPPLY-CHAIN</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                    rule: valid_cyclonedx_sbom == true
                  </p>
                </div>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-amber-500/10 text-amber-500 font-bold">
                  WARNING
                </span>
              </div>
            </div>
          </div>

          {/* Copyable CI/CD Integration Snippet */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-500" />
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  CI/CD Pipeline Integration (Fail-Closed)
                </span>
              </div>
              <button
                onClick={() => copySnippet(`GATE_RESP=$(curl -s -w "%{http_code}" -o /tmp/gate_res.json "http://localhost:8000/gates/evaluate?application_id=$APP_ID&format=json")\nSTATUS_CODE=$(echo "$GATE_RESP" | tail -n1)\nif [ "$STATUS_CODE" -ne 200 ]; then\n  echo "❌ Security Gate FAILED. Deployment blocked."\n  cat /tmp/gate_res.json\n  exit 1\nfi\necho "✓ Security Gate PASSED."`)}
                className="inline-flex items-center gap-1 text-xs text-emerald-500 hover:text-emerald-400 font-medium"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Script</span>
              </button>
            </div>

            <pre className="p-3 rounded-lg bg-slate-900 text-slate-200 font-mono text-[11px] overflow-x-auto leading-relaxed border border-slate-800">
{`# SecureBuild Deterministic Gate Check
GATE_RESP=$(curl -s -w "%{http_code}" -o /tmp/gate_res.json \\
  "http://localhost:8000/gates/evaluate?application_id=$APP_ID&format=json")

STATUS_CODE=$(echo "$GATE_RESP" | tail -n1)

if [ "$STATUS_CODE" -ne 200 ]; then
  echo "❌ Security Gate FAILED. Deployment blocked by SecureBuild OPA policy."
  cat /tmp/gate_res.json
  exit 1
fi

echo "✓ Security Gate PASSED. Proceeding to artifact promotion."`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
