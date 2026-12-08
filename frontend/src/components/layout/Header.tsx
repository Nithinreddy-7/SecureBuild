'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { 
  Search, 
  Bell, 
  Command, 
  ChevronDown, 
  Moon, 
  Sun, 
  Settings, 
  LogOut, 
  Plus,
  Play,
  FileUp,
  ShieldAlert,
  AppWindow,
  Users2,
  ExternalLink,
  CheckCheck
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/context/AppContext';

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const { 
    theme, 
    toggleTheme, 
    user, 
    logout, 
    setIsCommandPaletteOpen,
    notifications,
    unreadNotificationCount,
    markAllNotificationsAsRead,
    dismissNotification
  } = useApp();

  const [notificationOpen, setNotificationOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);

  // Generate dynamic breadcrumb segments
  const segments = pathname.split('/').filter(Boolean);
  const breadcrumbItems = segments.map((seg, idx) => {
    const href = '/' + segments.slice(0, idx + 1).join('/');
    const title = seg.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    return { title, href };
  });

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <header className="h-14 bg-white/95 dark:bg-[#070A11]/95 border-b border-slate-200 dark:border-[#162032] flex items-center justify-between px-4 sm:px-6 sticky top-0 z-20 backdrop-blur-md transition-colors">
      {/* Breadcrumb Navigation & Mobile Toggle */}
      <div className="flex items-center gap-3 min-w-0">
        <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
          <Link href="/dashboard" className="hover:text-slate-900 dark:hover:text-white transition-colors">
            SecureBuild
          </Link>
          {breadcrumbItems.length > 0 && (
            <>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              {breadcrumbItems.map((item, idx) => {
                const isLast = idx === breadcrumbItems.length - 1;
                return (
                  <React.Fragment key={item.href}>
                    {idx > 0 && <span className="text-slate-300 dark:text-slate-600">/</span>}
                    {isLast ? (
                      <span className="text-slate-900 dark:text-white font-semibold truncate max-w-[180px]">
                        {item.title}
                      </span>
                    ) : (
                      <Link href={item.href} className="hover:text-slate-900 dark:hover:text-white transition-colors truncate max-w-[140px]">
                        {item.title}
                      </Link>
                    )}
                  </React.Fragment>
                );
              })}
            </>
          )}
        </nav>
      </div>

      {/* Center Search Input Trigger */}
      <div className="flex-1 flex items-center justify-center max-w-md mx-2 sm:mx-6">
        <button
          type="button"
          onClick={() => setIsCommandPaletteOpen(true)}
          className="relative w-full flex items-center text-left py-1.5 pl-8 pr-12 border border-slate-200 dark:border-slate-800 rounded-lg text-xs bg-slate-50 dark:bg-slate-900/80 text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-600 dark:hover:text-slate-300 transition-all cursor-pointer shadow-2xs"
        >
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <span className="truncate">Search CVEs, apps, dependencies, actions...</span>
          <div className="absolute inset-y-0 right-0 pr-2 flex items-center pointer-events-none">
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded shadow-2xs">
              <Command className="w-2.5 h-2.5" /> K
            </kbd>
          </div>
        </button>
      </div>

      {/* Right Action Controls */}
      <div className="flex items-center gap-2">
        {/* Quick Create Dropdown */}
        <div className="relative">
          <button
            onClick={() => setQuickCreateOpen(!quickCreateOpen)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span className="hidden sm:inline">Create</span>
            <ChevronDown className="w-3 h-3 text-emerald-200" />
          </button>

          {quickCreateOpen && (
            <div className="absolute right-0 top-10 z-40 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-1 animate-slideDown">
              <Link
                href="/applications?action=new"
                onClick={() => setQuickCreateOpen(false)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                <AppWindow className="w-4 h-4 text-emerald-500" />
                <span>Register Application</span>
              </Link>
              <Link
                href="/scans?action=new"
                onClick={() => setQuickCreateOpen(false)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                <Play className="w-4 h-4 text-blue-500 fill-current" />
                <span>Dispatch Security Scan</span>
              </Link>
              <Link
                href="/sbom?action=upload"
                onClick={() => setQuickCreateOpen(false)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                <FileUp className="w-4 h-4 text-cyan-500" />
                <span>Upload CycloneDX SBOM</span>
              </Link>
              <Link
                href="/pipelines?action=trigger"
                onClick={() => setQuickCreateOpen(false)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                <ShieldAlert className="w-4 h-4 text-amber-500" />
                <span>Evaluate Security Gate</span>
              </Link>
            </div>
          )}
        </div>

        {/* Theme Switcher */}
        <button
          onClick={toggleTheme}
          className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
          title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-slate-600" />
          )}
        </button>

        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => setNotificationOpen(!notificationOpen)}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors relative"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
            )}
          </button>

          {notificationOpen && (
            <div className="absolute right-0 top-11 z-40 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-3 animate-slideDown">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">Notifications</span>
                  {unreadNotificationCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-400 font-semibold">
                      {unreadNotificationCount} new
                    </span>
                  )}
                </div>
                <button
                  onClick={markAllNotificationsAsRead}
                  className="text-[11px] text-slate-500 hover:text-emerald-500 flex items-center gap-1 transition-colors"
                >
                  <CheckCheck className="w-3 h-3" />
                  Mark all read
                </button>
              </div>

              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {notifications.length > 0 ? (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={cn(
                        "p-2.5 rounded-lg text-xs transition-colors border",
                        n.read
                          ? "bg-slate-50/50 dark:bg-slate-900/40 border-transparent text-slate-500 dark:text-slate-400"
                          : "bg-emerald-500/5 dark:bg-emerald-500/10 border-emerald-500/20 text-slate-800 dark:text-slate-200"
                      )}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-slate-900 dark:text-white text-xs">{n.title}</span>
                        <span className="text-[10px] font-mono text-slate-400">{n.timestamp}</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{n.message}</p>
                      {n.link && (
                        <Link
                          href={n.link}
                          onClick={() => setNotificationOpen(false)}
                          className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                        >
                          View Details <ExternalLink className="w-2.5 h-2.5" />
                        </Link>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400">No active notifications</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative">
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
          >
            <div className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shadow-2xs">
              {user?.avatar || (user?.name ? user.name.slice(0, 2).toUpperCase() : 'US')}
            </div>
            <ChevronDown className="w-3 h-3 text-slate-400 hidden sm:block" />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 top-11 z-40 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-1.5 animate-slideDown">
              <div className="p-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                <div className="font-semibold text-xs text-slate-900 dark:text-white">{user?.name || 'Security Practitioner'}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user?.email || 'security@securebuild.io'}</div>
                <div className="mt-1.5">
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 capitalize">
                    {user?.role || 'viewer'}
                  </span>
                </div>
              </div>

              <Link
                href="/profile"
                onClick={() => setUserMenuOpen(false)}
                className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                <span>Security Profile</span>
              </Link>
              <Link
                href="/team"
                onClick={() => setUserMenuOpen(false)}
                className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                <Users2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Team & Access (RBAC)</span>
              </Link>
              <Link
                href="/settings"
                onClick={() => setUserMenuOpen(false)}
                className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                <Settings className="w-3.5 h-3.5 text-slate-400" />
                <span>Workspace Settings</span>
              </Link>

              <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
