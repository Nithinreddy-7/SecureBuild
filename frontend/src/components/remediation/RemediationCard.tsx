'use client';

import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import { 
  ArrowRight, 
  CheckCircle2, 
  Circle, 
  Clock, 
  GitPullRequest, 
  Check, 
  X, 
  ExternalLink, 
  FileDiff, 
  ShieldCheck, 
  Sparkles,
  ChevronRight
} from 'lucide-react';

interface RemediationProps {
  remediation: {
    id: string;
    cve: string;
    app: string;
    appEnv: string;
    currentVersion: string;
    recommendedVersion: string;
    status: string;
    componentName?: string;
    manifestFile?: string;
    diffSnippet?: string;
    aiExplanation?: string;
  };
  onStatusChange?: (id: string, newStatus: string) => void;
}

export function RemediationCard({ remediation, onStatusChange }: RemediationProps) {
  const { showToast } = useApp();
  const steps = ['Pending', 'In Progress', 'Testing', 'Validated', 'Deployed'];
  const [currentStatus, setCurrentStatus] = useState(remediation.status || 'Pending');
  const [showDiffModal, setShowDiffModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const currentStepIndex = steps.indexOf(currentStatus);

  const handleApprove = async () => {
    setIsProcessing(true);
    showToast(`Approving remediation for ${remediation.cve}...`, 'info');
    try {
      await api.approveRemediation(remediation.id);
      setCurrentStatus('Validated');
      if (onStatusChange) onStatusChange(remediation.id, 'Validated');
      showToast('✓ Remediation approved. PR created & CI test pipeline queued.', 'success');
    } catch {
      showToast('Failed to approve remediation', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async () => {
    setIsProcessing(true);
    try {
      await api.rejectRemediation(remediation.id);
      setCurrentStatus('Rejected');
      if (onStatusChange) onStatusChange(remediation.id, 'Rejected');
      showToast('✕ Remediation rejected by SecOps.', 'warning');
    } catch {
      showToast('Failed to reject remediation', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Card className="mb-4 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all overflow-hidden bg-white dark:bg-slate-900">
      <CardContent className="p-5">
        {/* Top Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">{remediation.cve}</span>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm">{remediation.app}</span>
              <Badge 
                variant={
                  (remediation.appEnv || '').toLowerCase() === 'prod' 
                    ? 'prod' 
                    : (remediation.appEnv || '').toLowerCase() === 'staging' 
                    ? 'staging' 
                    : 'dev'
                }
                size="xs"
              >
                {remediation.appEnv}
              </Badge>
              {currentStatus === 'Rejected' && (
                <Badge variant="failed" size="xs">
                  Rejected
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Automated upgrade rule for vulnerable dependency manifest ({remediation.componentName || 'package'})
            </p>
          </div>

          {/* Version Upgrade Diff Badge & Modal Link */}
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-lg">
              <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300">
                v{remediation.currentVersion}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                v{remediation.recommendedVersion}
              </span>
            </div>

            <button
              onClick={() => setShowDiffModal(!showDiffModal)}
              className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-medium px-2 py-1 rounded hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
            >
              <FileDiff className="w-3.5 h-3.5" />
              <span>{showDiffModal ? 'Hide Diff' : 'View Diff'}</span>
            </button>
          </div>
        </div>

        {/* Inline Dependency Diff Viewer */}
        {showDiffModal && (
          <div className="mb-5 p-3.5 bg-slate-950 text-slate-100 rounded-lg font-mono text-xs border border-slate-800 animate-in fade-in duration-150">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-slate-400 text-[11px]">
              <span className="flex items-center gap-1.5">
                <GitPullRequest className="w-3.5 h-3.5 text-purple-400" />
                {remediation.manifestFile || 'package.json'} (Dependency version bump)
              </span>
              <span className="text-emerald-400 font-sans">SemVer: Patch upgrade (+0 breaks)</span>
            </div>
            <div className="space-y-0.5 text-[11px]">
              <div className="text-slate-500">@@ -14,5 +14,5 @@ dependencies @@</div>
              <div className="text-rose-400 bg-rose-950/40 px-1 rounded">
                -  "{remediation.componentName || 'dependency-pkg'}": "{remediation.currentVersion}",
              </div>
              <div className="text-emerald-400 bg-emerald-950/40 px-1 rounded">
                +  "{remediation.componentName || 'dependency-pkg'}": "{remediation.recommendedVersion}",
              </div>
            </div>
            {remediation.aiExplanation && (
              <p className="mt-2.5 pt-2 border-t border-slate-800 text-[11px] font-sans text-slate-400">
                💡 {remediation.aiExplanation}
              </p>
            )}
          </div>
        )}

        {/* Stepper with Localized Actions */}
        <div className="relative pt-2 pb-1">
          <div className="flex items-center justify-between relative">
            {steps.map((step, idx) => {
              const isCompleted = currentStepIndex >= 0 && idx < currentStepIndex;
              const isCurrent = idx === currentStepIndex;
              const isPending = idx > currentStepIndex || currentStepIndex === -1;

              return (
                <div key={step} className="flex-1 flex flex-col items-center relative">
                  {/* Track line */}
                  {idx !== 0 && (
                    <div
                      className={`absolute top-3.5 right-[50%] w-full h-[2px] -z-0 transition-colors ${
                        isCompleted ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                  )}

                  {/* Node Icon */}
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center z-10 border-2 transition-all ${
                      isCompleted
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                        : isCurrent
                        ? 'border-blue-600 bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 ring-4 ring-blue-50 dark:ring-blue-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-300 dark:text-slate-600'
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : isCurrent ? (
                      <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
                    )}
                  </div>

                  {/* Step Label */}
                  <span
                    className={`text-[11px] mt-1.5 font-medium ${
                      isCurrent
                        ? 'text-blue-600 dark:text-blue-400 font-semibold'
                        : isCompleted
                        ? 'text-slate-800 dark:text-slate-200'
                        : 'text-slate-400'
                    }`}
                  >
                    {step}
                  </span>

                  {/* Localized Action Anchor: Directly on Pending */}
                  {step === 'Pending' && currentStatus === 'Pending' && (
                    <div className="mt-2 flex items-center gap-1.5 z-20 animate-in fade-in duration-150">
                      <button
                        onClick={handleApprove}
                        disabled={isProcessing}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md shadow-2xs transition-colors disabled:opacity-50"
                        title="Authorize patch generation and CI trigger"
                      >
                        <Check className="w-3 h-3 stroke-[2.5]" />
                        Approve
                      </button>
                      <button
                        onClick={handleReject}
                        disabled={isProcessing}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md transition-colors disabled:opacity-50"
                        title="Dismiss workflow"
                      >
                        <X className="w-3 h-3 text-slate-400" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
