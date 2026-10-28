'use client';

import React, { useState } from 'react';
import { mockRecentActivity } from '@/lib/mock-data';
import { 
  AlertTriangle, 
  Activity, 
  Wrench, 
  GitCommit, 
  ExternalLink, 
  UserPlus, 
  Copy, 
  Check, 
  Sparkles,
  Flame,
  GitPullRequest
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { Badge, BadgeVariant } from '@/components/ui/Badge';
import { AIRemediationData } from '@/components/remediation/AIRemediationDrawer';

interface RecentActivityProps {
  onOpenRemediation?: (data: AIRemediationData) => void;
}

export function RecentActivity({ onOpenRemediation }: RecentActivityProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [assignedMap, setAssignedMap] = useState<Record<string, string>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleCopy = (id: string, text: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleAssign = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const assignee = assignedMap[id] ? null : 'Security Lead (You)';
    if (assignee) {
      setAssignedMap(prev => ({ ...prev, [id]: assignee }));
      setToastMessage(`Assigned to ${assignee}`);
    } else {
      setAssignedMap(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setToastMessage(`Unassigned`);
    }
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleViewTicket = (desc: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setToastMessage(`Opening incident reference: ${desc.slice(0, 32)}...`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleQuickPatch = (activity: typeof mockRecentActivity[0], e: React.MouseEvent) => {
    e.stopPropagation();
    if (onOpenRemediation) {
      onOpenRemediation({
        cveId: activity.cveId || 'CVE-2024-1597',
        app: activity.description.includes('payment-gateway') ? 'payment-gateway' : 'user-auth-service',
        component: activity.component || 'postgresql-client',
        currentVersion: activity.currentVersion || '14.0',
        recommendedVersion: activity.recommendedVersion || '14.5',
        epss: activity.epss || 0.942,
        cisaKev: activity.cisaKev ?? true
      });
    }
  };

  return (
    <div className="space-y-2.5">
      {toastMessage && (
        <div className="px-3 py-1.5 bg-slate-900 dark:bg-slate-800 text-white text-xs rounded-md shadow-md flex items-center justify-between animate-fadeIn border border-slate-700">
          <span>{toastMessage}</span>
        </div>
      )}

      {mockRecentActivity.map((activity) => {
        const isAssigned = !!assignedMap[activity.id];
        const isVulnOrRemediation = activity.type === 'vuln' || activity.type === 'remediation';

        return (
          <div
            key={activity.id}
            className="group relative flex items-start gap-3 p-3 bg-white dark:bg-slate-900 hover:bg-slate-50/90 dark:hover:bg-slate-800/60 rounded-lg border border-slate-200/80 dark:border-slate-800 transition-all shadow-2xs"
          >
            {/* Type Indicator Icon with Dark-Mode-Safe Translucent Backgrounds */}
            <div className="mt-0.5 shrink-0 p-1.5 rounded-md bg-slate-100 dark:bg-slate-800/80">
              {activity.type === 'vuln' && <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />}
              {activity.type === 'scan' && <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
              {activity.type === 'remediation' && <Wrench className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
              {activity.type === 'deploy' && <GitCommit className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
            </div>

            {/* Event Description & Metadata */}
            <div className="flex-1 min-w-0 pr-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-slate-900 dark:text-slate-100 font-medium leading-snug line-clamp-2">
                  {activity.description}
                </p>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Badge
                    variant={activity.severity.toLowerCase() as BadgeVariant}
                    size="xs"
                  >
                    {activity.severity}
                  </Badge>
                </div>
              </div>

              {/* Exploitability (EPSS) & CISA KEV tags if available */}
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                <span>{formatDate(activity.date)}</span>

                {activity.epss && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 px-1.5 py-0.2 rounded border border-rose-200 dark:border-rose-500/20 font-bold">
                    <Flame className="w-2.5 h-2.5 fill-current" />
                    EPSS {(activity.epss * 100).toFixed(1)}%
                  </span>
                )}

                {activity.cisaKev && (
                  <Badge variant="kev" size="xs">
                    CISA KEV
                  </Badge>
                )}

                {isAssigned && (
                  <span className="text-purple-600 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-1.5 py-0.2 rounded font-sans text-[10px] font-semibold border border-purple-200 dark:border-purple-800">
                    Assigned: {assignedMap[activity.id]}
                  </span>
                )}
              </div>
            </div>

            {/* HOVER QUICK-ACTION BUTTONS with one-click AI Sandbox */}
            <div className="hidden group-hover:flex items-center gap-1 absolute right-3 bottom-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs pl-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 shadow-md animate-fadeIn z-10">
              {isVulnOrRemediation && onOpenRemediation && (
                <button
                  onClick={(e) => handleQuickPatch(activity, e)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded border border-blue-200 dark:border-blue-800 transition-colors"
                  title="Auto-Generate PR & Test Patch in Sandbox"
                >
                  <Sparkles className="w-3 h-3 text-blue-500" />
                  <span>AI Patch</span>
                </button>
              )}

              <button
                onClick={(e) => handleViewTicket(activity.description, e)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                title="View in incident tracker"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Ticket</span>
              </button>

              <button
                onClick={(e) => handleAssign(activity.id, e)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded transition-colors ${
                  isAssigned
                    ? 'text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60'
                    : 'text-slate-700 dark:text-slate-300 hover:text-purple-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Assign event to owner"
              >
                <UserPlus className="w-3 h-3" />
                <span>{isAssigned ? 'Assigned' : 'Assign'}</span>
              </button>

              <button
                onClick={(e) => handleCopy(activity.id, activity.description, e)}
                className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                title="Copy event payload"
              >
                {copiedId === activity.id ? (
                  <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
