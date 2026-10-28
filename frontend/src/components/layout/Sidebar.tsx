'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  ShieldCheck, 
  LayoutDashboard, 
  AppWindow, 
  AlertTriangle, 
  Activity, 
  PackageSearch, 
  Wrench, 
  GitCommit,
  Settings,
  Moon,
  Sun,
  KeyRound
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/context/AppContext';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, badge: null },
  { name: 'Applications', href: '/applications', icon: AppWindow, badge: '5' },
  { name: 'Vulnerabilities', href: '/vulnerabilities', icon: AlertTriangle, badge: '10' },
  { name: 'Scans', href: '/scans', icon: Activity, badge: null },
  { name: 'SBOM Explorer', href: '/sbom', icon: PackageSearch, badge: '45+' },
  { name: 'Remediation', href: '/remediation', icon: Wrench, badge: '5' },
  { name: 'Pipelines', href: '/pipelines', icon: GitCommit, badge: 'Active' },
  { name: 'Settings', href: '/settings', icon: Settings, badge: null },
];

export function Sidebar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useApp();

  return (
    <aside className="flex flex-col w-60 bg-[#0B1120] text-slate-300 h-screen fixed top-0 left-0 z-30 border-r border-slate-800/80 shadow-lg select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between h-14 px-4 border-b border-slate-800/80">
        <Link href="/dashboard" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 group-hover:bg-blue-500 transition-colors">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="text-sm font-bold tracking-tight text-white block leading-none">
              SecureBuild
            </span>
            <span className="text-[10px] font-mono text-slate-400 block tracking-wider uppercase mt-0.5">
              Continuous AppSec
            </span>
          </div>
        </Link>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto">
        <div className="px-2 pb-2 text-[10px] font-mono font-bold tracking-wider text-slate-500 uppercase">
          Platform Hub
        </div>

        {navigation.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center justify-between px-2.5 py-2 text-xs font-medium rounded-lg transition-all group relative",
                isActive
                  ? "bg-blue-600 text-white shadow-sm font-semibold"
                  : "text-slate-400 hover:bg-slate-800/80 hover:text-slate-100"
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <item.icon
                  className={cn(
                    "w-4 h-4 shrink-0 transition-colors",
                    isActive ? "text-white" : "text-slate-400 group-hover:text-slate-200"
                  )}
                />
                <span className="truncate">{item.name}</span>
              </div>

              {item.badge && (
                <span
                  className={cn(
                    "text-[10px] font-mono px-1.5 py-0.2 rounded font-semibold",
                    isActive
                      ? "bg-blue-700/80 text-blue-100"
                      : "bg-slate-800 text-slate-400 group-hover:text-slate-200"
                  )}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Theme Quick Switcher & Cluster Beacon Footer */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-950/40 text-[11px] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Appearance</span>
          <button
            onClick={toggleTheme}
            className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium transition-colors"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3 h-3 text-amber-400" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3 h-3 text-blue-400" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>

        <div className="pt-1.5 border-t border-slate-800/60">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-slate-300 font-medium">Cluster Healthy</span>
            </span>
            <span className="font-mono text-[10px] text-slate-500">v2.4.0</span>
          </div>
          <p className="text-[10px] text-slate-500 leading-tight">
            OPA policies active • SBOM engine ready
          </p>
        </div>
      </div>
    </aside>
  );
}
