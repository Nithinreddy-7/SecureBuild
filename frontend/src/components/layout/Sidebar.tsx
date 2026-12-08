'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { 
  ShieldCheck, 
  LayoutDashboard, 
  AppWindow, 
  AlertTriangle, 
  Activity, 
  PackageSearch, 
  Wrench, 
  GitCommit,
  ShieldAlert,
  FileCode2,
  Radar,
  Radio,
  Puzzle,
  ScrollText,
  Users2,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Building2,
  Check,
  Sparkles,
  ExternalLink,
  LogOut
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/context/AppContext';

interface NavSection {
  title: string;
  items: {
    name: string;
    href: string;
    icon: any;
    badge?: string | number | null;
    badgeVariant?: 'default' | 'critical' | 'mint' | 'cyan';
  }[];
}

const navSections: NavSection[] = [
  {
    title: 'OVERVIEW',
    items: [
      { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard }
    ]
  },
  {
    title: 'APPLICATION SECURITY',
    items: [
      { name: 'Applications', href: '/applications', icon: AppWindow, badge: '6' },
      { name: 'Vulnerabilities', href: '/vulnerabilities', icon: AlertTriangle, badge: 'Critical', badgeVariant: 'critical' },
      { name: 'Security Scans', href: '/scans', icon: Activity },
      { name: 'SBOM Explorer', href: '/sbom', icon: PackageSearch, badge: 'CycloneDX', badgeVariant: 'cyan' },
      { name: 'Attack Surface', href: '/attack-surface', icon: Radar }
    ]
  },
  {
    title: 'DEVSECOPS',
    items: [
      { name: 'Pipelines', href: '/pipelines', icon: GitCommit, badge: 'Live', badgeVariant: 'mint' },
      { name: 'Security Gates', href: '/gates', icon: ShieldAlert },
      { name: 'Policies', href: '/policies', icon: FileCode2 },
      { name: 'Remediation', href: '/remediation', icon: Wrench, badge: '4' }
    ]
  },
  {
    title: 'INTELLIGENCE',
    items: [
      { name: 'Monitoring & Feeds', href: '/monitoring', icon: Radio, badge: 'OSV' }
    ]
  },
  {
    title: 'ADMINISTRATION',
    items: [
      { name: 'Integrations', href: '/integrations', icon: Puzzle, badge: '12' },
      { name: 'Audit Logs', href: '/audit-logs', icon: ScrollText },
      { name: 'Team & Access', href: '/team', icon: Users2 },
      { name: 'Settings', href: '/settings', icon: Settings }
    ]
  }
];

const WORKSPACES = [
  { id: 'ws-1', name: 'Acme Production', env: 'AWS US-East', tier: 'Enterprise Tier' },
  { id: 'ws-2', name: 'Staging Cluster', env: 'GCP Europe-West', tier: 'DevSecOps Sandbox' },
  { id: 'ws-3', name: 'Security Audit Lab', env: 'Isolated DMZ', tier: 'Compliance Lab' }
];

export function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar, activeWorkspace, setActiveWorkspace, user, logout } = useApp();
  const [workspaceOpen, setWorkspaceOpen] = useState(false);

  return (
    <aside 
      className={cn(
        "fixed top-0 left-0 z-30 h-screen select-none transition-all duration-200 ease-out-expo flex flex-col border-r shadow-xs",
        "bg-[#070A11] dark:bg-[#070A11] border-[#162032] text-slate-300",
        sidebarCollapsed ? "w-16" : "w-64"
      )}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between h-14 px-3.5 border-b border-[#162032]">
        <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0 group">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-sm shrink-0 group-hover:border-emerald-400 transition-colors">
            <ShieldCheck className="w-5 h-5 stroke-[2.2]" />
          </div>
          {!sidebarCollapsed && (
            <div className="truncate animate-fadeIn">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-white leading-none">
                  SecureBuild
                </span>
                <span className="text-[10px] font-mono px-1 py-0.2 rounded font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  2.0
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 block tracking-wider uppercase mt-0.5">
                Enterprise AppSec
              </span>
            </div>
          )}
        </Link>

        {!sidebarCollapsed && (
          <button
            onClick={toggleSidebar}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
            title="Collapse Sidebar"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Workspace Context Selector */}
      {!sidebarCollapsed && (
        <div className="p-2.5 border-b border-[#162032] relative">
          <button
            onClick={() => setWorkspaceOpen(!workspaceOpen)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/60 hover:bg-slate-900 border border-slate-800 text-left transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <div className="truncate">
                <div className="text-xs font-semibold text-white truncate">{activeWorkspace.split(' (')[0]}</div>
                <div className="text-[10px] text-slate-400 font-mono truncate">{activeWorkspace.split(' (')[1]?.replace(')', '') || 'Production'}</div>
              </div>
            </div>
            <ChevronDown className={cn("w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform", workspaceOpen ? "rotate-180" : "")} />
          </button>

          {workspaceOpen && (
            <div className="absolute top-14 left-2.5 right-2.5 z-40 bg-slate-900 border border-slate-800 rounded-lg shadow-xl p-1 animate-slideDown">
              <div className="px-2 py-1 text-[10px] font-mono font-bold tracking-wider text-slate-400 uppercase">
                Workspaces
              </div>
              {WORKSPACES.map(ws => {
                const isSelected = activeWorkspace.includes(ws.name);
                return (
                  <button
                    key={ws.id}
                    onClick={() => {
                      setActiveWorkspace(`${ws.name} (${ws.env})`);
                      setWorkspaceOpen(false);
                    }}
                    className={cn(
                      "w-full text-left px-2 py-1.5 rounded-md text-xs flex items-center justify-between transition-colors",
                      isSelected ? "bg-emerald-500/10 text-emerald-300 font-medium" : "text-slate-300 hover:bg-slate-800"
                    )}
                  >
                    <div>
                      <div className="font-medium text-white">{ws.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{ws.env} • {ws.tier}</div>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Navigation List */}
      <nav className="flex-1 px-2 py-3 space-y-4 overflow-y-auto overflow-x-hidden">
        {navSections.map((section) => (
          <div key={section.title} className="space-y-1">
            {!sidebarCollapsed ? (
              <div className="px-2.5 pb-1 text-[10px] font-mono font-bold tracking-wider text-slate-500 uppercase">
                {section.title}
              </div>
            ) : (
              <div className="h-px bg-slate-800/80 my-2 mx-1" />
            )}

            {section.items.map((item) => {
              const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
              
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  title={sidebarCollapsed ? item.name : undefined}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-lg transition-all group relative",
                    isActive
                      ? "bg-emerald-500/15 text-emerald-300 font-semibold border border-emerald-500/20"
                      : "text-slate-400 hover:bg-slate-900/80 hover:text-slate-100"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <item.icon
                      className={cn(
                        "w-4 h-4 shrink-0 transition-colors",
                        isActive ? "text-emerald-400" : "text-slate-400 group-hover:text-slate-200"
                      )}
                    />
                    {!sidebarCollapsed && <span className="truncate">{item.name}</span>}
                  </div>

                  {!sidebarCollapsed && item.badge && (
                    <span
                      className={cn(
                        "text-[10px] font-mono px-1.5 py-0.2 rounded font-semibold",
                        item.badgeVariant === 'critical'
                          ? "bg-rose-500/15 text-rose-300 border border-rose-500/25"
                          : item.badgeVariant === 'mint'
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/25"
                          : item.badgeVariant === 'cyan'
                          ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/25"
                          : "bg-slate-800 text-slate-300 border border-slate-700/60"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Dynamic Authenticated User Profile */}
      <div className="p-2 border-t border-[#162032]">
        {!sidebarCollapsed ? (
          <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800/80 flex items-center justify-between gap-2 group">
            <Link href="/settings" className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-90 transition-opacity">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                {user?.avatar || (user?.name ? user.name.slice(0, 2).toUpperCase() : 'US')}
              </div>
              <div className="truncate">
                <div className="text-xs font-semibold text-white truncate leading-tight">
                  {user?.name || 'Security Practitioner'}
                </div>
                <div className="text-[10px] text-slate-400 font-mono truncate">
                  {user?.email || 'security@securebuild.io'}
                </div>
                <div className="mt-0.5">
                  <span className="text-[9px] font-mono px-1 py-0.2 rounded font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 capitalize">
                    {user?.role || 'viewer'}
                  </span>
                </div>
              </div>
            </Link>
            <button
              onClick={() => {
                logout();
                router.push('/login');
              }}
              className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 transition-colors shrink-0"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center py-1">
            <Link
              href="/settings"
              title={`${user?.name || 'User'} (${user?.role || 'viewer'})`}
              className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shadow-xs hover:ring-2 hover:ring-emerald-400 transition-all"
            >
              {user?.avatar || (user?.name ? user.name.slice(0, 2).toUpperCase() : 'US')}
            </Link>
          </div>
        )}
      </div>

      {/* Footer / Expand Toggle when Collapsed */}
      <div className="p-2 border-t border-[#162032] flex items-center justify-between">
        {sidebarCollapsed ? (
          <button
            onClick={toggleSidebar}
            className="w-full py-1.5 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title="Expand Sidebar"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <div className="w-full flex items-center justify-between text-[11px] text-slate-500 px-1 font-mono">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              SecOps Engine v2.0
            </span>
            <span className="text-[10px] text-slate-600">SOC2 Type II</span>
          </div>
        )}
      </div>
    </aside>
  );
}
