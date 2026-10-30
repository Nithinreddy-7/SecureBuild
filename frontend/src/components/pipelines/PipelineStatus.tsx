'use client';

import React, { useState, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { 
  Check, 
  Loader2, 
  X, 
  ChevronDown, 
  ChevronUp, 
  Copy, 
  RotateCw, 
  ExternalLink, 
  Clock, 
  GitBranch, 
  Terminal,
  ShieldAlert,
  FileCode
} from 'lucide-react';
import { api } from '@/lib/api';

export interface StageItem {
  name: string;
  status: 'success' | 'running' | 'failed' | 'pending';
  duration_s?: number;
}

export interface PipelineRunProps {
  run: {
    id: string;
    app: string;
    type: 'GitLab' | 'Jenkins' | string;
    trigger: string;
    status: 'Success' | 'Failed' | 'Running' | string;
    duration: string;
    stages: (string | StageItem | any)[];
    commit?: string;
    branch?: string;
    errorSnippet?: {
      stage: string;
      exitCode: number;
      policyViolated?: string;
      lines: string[];
    };
  };
  onRerun?: () => void;
}

const STANDARD_STAGES = [
  'checkout',
  'secret-scan',
  'sbom-generation',
  'sast-scan',
  'dependency-scan',
  'build',
  'container-scan',
  'test',
  'security-gate',
  'deploy'
];

export function PipelineStatus({ run, onRerun }: PipelineRunProps) {
  const [isLogExpanded, setIsLogExpanded] = useState<boolean>(run.status === 'Failed');
  const [copied, setCopied] = useState<boolean>(false);
  const [retrying, setRetrying] = useState<boolean>(false);

  // Normalize stages to always be StageItem[]
  const normalizedStages: StageItem[] = useMemo(() => {
    if (!run.stages || run.stages.length === 0) {
      return STANDARD_STAGES.map(name => ({
        name,
        status: (run.status === 'Success' ? 'success' : 'pending') as any
      }));
    }

    // If elements are objects
    if (typeof run.stages[0] === 'object' && run.stages[0] !== null) {
      return run.stages.map((s: any) => ({
        name: typeof s.name === 'string' ? s.name : String(s),
        status: ((s.status || 'pending').toLowerCase()) as any,
        duration_s: s.duration_s
      }));
    }

    // If elements are strings
    const strStages = run.stages as string[];
    const runSt = (run.status || 'running').toLowerCase();

    return strStages.map((name, idx) => {
      let st: 'success' | 'running' | 'failed' | 'pending' = 'pending';
      if (runSt === 'success') {
        st = 'success';
      } else if (runSt === 'failed') {
        st = idx === strStages.length - 1 ? 'failed' : 'success';
      } else if (runSt === 'running') {
        if (idx < strStages.length - 1) st = 'success';
        else if (idx === strStages.length - 1) st = 'running';
        else st = 'pending';
      }
      return { name, status: st };
    });
  }, [run.stages, run.status]);

  // Extract failed stage as a clean string name
  const failedStageName: string = useMemo(() => {
    if (run.errorSnippet?.stage && typeof run.errorSnippet.stage === 'string') {
      return run.errorSnippet.stage;
    }
    const failedObj = normalizedStages.find(s => s.status === 'failed');
    if (failedObj && typeof failedObj.name === 'string') {
      return failedObj.name;
    }
    return 'security-gate';
  }, [run.errorSnippet, normalizedStages]);

  // Fallback realistic error log if run is failed
  const errorDetails = {
    stage: failedStageName,
    exitCode: run.errorSnippet?.exitCode ?? 1,
    policyViolated: run.errorSnippet?.policyViolated || (failedStageName === 'security-gate'
      ? 'OPA-Gate-01: Critical vulnerabilities found in application (threshold: 0)'
      : `Build process failed during ${failedStageName}`),
    lines: (run.errorSnippet?.lines && run.errorSnippet.lines.length > 0)
      ? run.errorSnippet.lines
      : [
          `[INFO] Starting OPA Security Gate Policy Evaluation for ${run.app}...`,
          `[SCAN] Ingested CycloneDX SBOM: 45 components verified (SHA-256: 7e48f442)`,
          `[FAIL] High-risk vulnerability match detected in transitive dependency:`,
          `       ├─ Package: postgresql-client@14.0 (PURL: pkg:generic/postgresql-client@14.0)`,
          `       ├─ CVE-ID: CVE-2024-1597 | CVSS: 9.8 (CRITICAL)`,
          `       └─ Policy: policies/security-gates.rego:24 - deny_critical_vulnerabilities`,
          `[ERROR] Execution aborted: Build blocked by SecureBuild Admission Controller.`,
          `[ERROR] Process completed with exit code 1.`
        ]
  };

  const handleCopyLog = () => {
    navigator.clipboard?.writeText(errorDetails.lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleRerun = async () => {
    setRetrying(true);
    try {
      await api.rerunPipeline(run.id);
      if (onRerun) {
        onRerun();
      }
    } catch (e) {
      console.warn('Failed to rerun pipeline:', e);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Card className="mb-4 overflow-hidden border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all bg-white dark:bg-slate-900">
      <CardContent className="p-5">
        {/* Header Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900 dark:text-white text-sm tracking-tight">{run.app}</span>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <GitBranch className="w-3 h-3 text-slate-400" />
                {run.branch || 'main'}
              </span>
            </div>

            <Badge variant="default" size="xs" className="font-mono">
              {run.type}
            </Badge>

            <span className="text-xs text-slate-500 dark:text-slate-400">
              Trigger: <strong className="font-medium text-slate-700 dark:text-slate-300">{run.trigger}</strong>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {run.duration}
            </div>

            <Badge
              variant={
                run.status === 'Success'
                  ? 'success'
                  : run.status === 'Failed'
                  ? 'failed'
                  : 'running'
              }
              dot
            >
              {run.status}
            </Badge>
          </div>
        </div>

        {/* CI/CD Stepper Flow */}
        <div className="py-2 overflow-x-auto">
          <div className="flex items-center justify-between min-w-[720px] relative">
            {normalizedStages.map((stageObj, idx) => {
              const isCompleted = stageObj.status === 'success';
              const isRunning = stageObj.status === 'running';
              const isFailed = stageObj.status === 'failed';
              const isPending = stageObj.status === 'pending';

              return (
                <div key={stageObj.name + '-' + idx} className="flex-1 flex flex-col items-center relative group px-1">
                  {/* Connecting track line */}
                  {idx !== 0 && (
                    <div
                      className={`absolute top-3.5 right-[50%] w-full h-[2px] -z-0 transition-colors ${
                        isCompleted
                          ? 'bg-emerald-500'
                          : isFailed
                          ? 'bg-rose-400'
                          : isRunning
                          ? 'bg-blue-400'
                          : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                  )}

                  {/* Node icon pill */}
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center z-10 border-2 transition-all shadow-2xs ${
                      isCompleted
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                        : isRunning
                        ? 'border-blue-500 bg-blue-50 text-blue-600 ring-2 ring-blue-100 dark:bg-blue-950/60 dark:text-blue-400 dark:ring-blue-900/40'
                        : isFailed
                        ? 'border-rose-500 bg-rose-50 text-rose-600 ring-4 ring-rose-50 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-950/40 animate-pulse'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-300 dark:text-slate-500'
                    }`}
                    title={`${stageObj.name}: ${stageObj.status}`}
                  >
                    {isCompleted && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" />}
                    {isFailed && <X className="w-3.5 h-3.5 stroke-[2.5]" />}
                    {isPending && <div className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />}
                  </div>

                  {/* Stage label */}
                  <span
                    className={`text-[10px] mt-1.5 font-medium tracking-tight whitespace-nowrap capitalize text-center ${
                      isCompleted
                        ? 'text-slate-700 dark:text-slate-300'
                        : isRunning
                        ? 'text-blue-600 dark:text-blue-400 font-semibold'
                        : isFailed
                        ? 'text-rose-600 dark:text-rose-400 font-semibold'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {stageObj.name.replace(/-/g, ' ')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actionable Error Log Drawer (When a stage has failed) */}
        {run.status === 'Failed' && (
          <div className="mt-5 border border-rose-200/90 dark:border-rose-900/50 rounded-lg bg-rose-50/40 dark:bg-rose-950/20 overflow-hidden transition-all">
            {/* Drawer Header Toggle */}
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-rose-100/50 dark:bg-rose-950/40 border-b border-rose-200/80 dark:border-rose-900/40">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-900 dark:text-rose-200">
                <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>
                  Stage Failure: <code className="font-mono text-rose-700 dark:text-rose-300 bg-rose-200/60 dark:bg-rose-900/50 px-1 py-0.5 rounded">[{errorDetails.stage}]</code>
                </span>
                <span className="text-slate-400 dark:text-slate-600">|</span>
                <span className="font-normal text-rose-700 dark:text-rose-300 text-[11px] truncate max-w-xs md:max-w-md">
                  {errorDetails.policyViolated}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyLog}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-800 dark:text-rose-200 hover:text-rose-950 bg-white/80 dark:bg-slate-800 hover:bg-white px-2 py-0.5 rounded border border-rose-200 dark:border-rose-800 shadow-2xs transition-colors"
                >
                  <Copy className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                  {copied ? 'Copied!' : 'Copy Snippet'}
                </button>
                <button
                  onClick={() => setIsLogExpanded(!isLogExpanded)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-800 dark:text-rose-200 hover:text-rose-950 px-2 py-0.5 rounded"
                >
                  {isLogExpanded ? (
                    <>
                      <span>Hide Log</span>
                      <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      <span>View Log</span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Inlined Log Terminal View */}
            {isLogExpanded && (
              <div className="p-3 bg-slate-950 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-slate-400 text-[10px]">
                  <span className="flex items-center gap-1.5">
                    <Terminal className="w-3 h-3 text-emerald-400" />
                    ci-runner-agent-04 / var/log/runner/job-7419.log
                  </span>
                  <span className="text-rose-400">exit status {errorDetails.exitCode}</span>
                </div>

                <div className="space-y-0.5">
                  {errorDetails.lines.map((line, lIdx) => (
                    <div key={lIdx} className="flex">
                      <span className="w-6 text-slate-600 select-none shrink-0 text-right pr-2">
                        {lIdx + 1}
                      </span>
                      <span
                        className={
                          line.includes('[FAIL]') || line.includes('[ERROR]')
                            ? 'text-rose-400 font-medium'
                            : line.includes('[INFO]')
                            ? 'text-sky-300'
                            : 'text-slate-300'
                        }
                      >
                        {line}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Local Action Row */}
                <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between">
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    <FileCode className="w-3.5 h-3.5 text-slate-500" />
                    <span>Rule reference: policies/security-gates.rego#L24</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleRerun}
                      disabled={retrying}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded transition-colors disabled:opacity-60"
                    >
                      <RotateCw className={`w-3 h-3 ${retrying ? 'animate-spin' : ''}`} />
                      {retrying ? 'Retrying Stage...' : 'Rerun Stage'}
                    </button>
                    <a
                      href="/remediation"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700 transition-colors"
                    >
                      Auto-Remediate
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
