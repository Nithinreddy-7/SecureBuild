'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  Search, 
  Bell, 
  UserCircle, 
  Command, 
  SlidersHorizontal,
  ChevronDown,
  Check,
  Moon,
  Sun,
  Settings,
  Key,
  LogOut,
  ShieldCheck,
  ExternalLink
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function Header() {
  const router = useRouter();
  const { theme, toggleTheme, user, logout, setIsCommandPaletteOpen } = useApp();
  const [selectedEnv, setSelectedEnv] = useState('All Environments');
  const [isEnvDropdownOpen, setIsEnvDropdownOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const envs = ['All Environments', 'Production (Prod)', 'Staging', 'Development (Dev)'];

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <header className="h-14 bg-white dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between px-6 sticky top-0 z-20 shadow-[0_1px_2px_0_rgba(15,23,42,0.03)] transition-colors">
      {/* Search Input Bar with Command Palette trigger (⌘K) */}
      <div className="flex-1 flex items-center max-w-lg">
        <button
          type="button"
          onClick={() => setIsCommandPaletteOpen(true)}
          className="relative w-full flex items-center text-left py-1.5 pl-9 pr-14 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-slate-50/75 dark:bg-slate-800/80 text-slate-400 hover:border-slate-300 dark:hover:border-slate-600 transition-all cursor-pointer shadow-2xs"
        >
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <span className="truncate">Search CVEs, SBOM packages, apps, or actions...</span>
          <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none">
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded shadow-2xs">
              <Command className="w-2.5 h-2.5" /> K
            </kbd>
          </div>
        </button>
      </div>

      {/* Right Controls */}
      <div className="ml-4 flex items-center gap-2 sm:gap-3">
        {/* Environment Filter Pill */}
        <div className="relative">
          <button
            onClick={() => setIsEnvDropdownOpen(!isEnvDropdownOpen)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750 rounded-lg transition-colors"
          >
            <SlidersHorizontal className="w-3 h-3 text-slate-400" />
            <span className="hidden sm:inline">{selectedEnv}</span>
            <span className="sm:hidden">{selectedEnv.split(' ')[0]}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {isEnvDropdownOpen && (
            <div className="absolute right-0 mt-1.5 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg py-1 z-30 animate-fadeIn text-xs">
              {envs.map((env) => (
                <button
                  key={env}
                  onClick={() => {
                    setSelectedEnv(env);
                    setIsEnvDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                >
                  <span>{env}</span>
                  {selectedEnv === env && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Dark Mode Toggle Button */}
        <button
          onClick={toggleTheme}
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400 hover:rotate-90 transition-transform duration-300" />
          ) : (
            <Moon className="w-4 h-4 text-slate-600 hover:-rotate-12 transition-transform duration-300" />
          )}
        </button>

        <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-800" />

        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => setNotificationOpen(!notificationOpen)}
            className="relative p-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            title="Notifications"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-1 right-1 block h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
          </button>

          {notificationOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl p-3 z-30 animate-fadeIn text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <span className="font-semibold text-slate-900 dark:text-white">Security Alerts</span>
                <span 
                  onClick={() => setNotificationOpen(false)}
                  className="text-[10px] text-blue-600 dark:text-blue-400 cursor-pointer hover:underline"
                >
                  Dismiss all
                </span>
              </div>
              <div className="mt-2 space-y-2">
                <div className="p-2 bg-red-50/70 dark:bg-red-950/40 border border-red-100 dark:border-red-900 rounded text-red-900 dark:text-red-300">
                  <p className="font-semibold text-[11px]">Critical CVE Detected</p>
                  <p className="text-[10px] text-red-700 dark:text-red-400">CVE-2024-35195 matched payment-gateway (prod)</p>
                </div>
                <div className="p-2 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 rounded text-blue-900 dark:text-blue-300">
                  <p className="font-semibold text-[11px]">Pipeline Gate Passed</p>
                  <p className="text-[10px] text-blue-700 dark:text-blue-400">user-auth-service deployed cleanly</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown Menu */}
        <div className="relative">
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2 pl-1 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none"
          >
            <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-2xs">
              {user?.avatar || 'AR'}
            </div>
            <div className="hidden sm:block text-left leading-none">
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                {user?.name || 'SecOps Admin'}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                {user?.email?.split('@')[0] || 'acme-corp'}
              </span>
            </div>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-1.5 z-30 animate-fadeIn text-xs">
              <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                <p className="font-bold text-slate-900 dark:text-white truncate">{user?.name}</p>
                <p className="text-[11px] text-slate-400 font-mono truncate">{user?.email}</p>
                <span className="inline-block mt-1 text-[10px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-1.5 py-0.2 rounded border border-purple-200 dark:border-purple-800">
                  {user?.role || 'Lead SecOps'}
                </span>
              </div>

              <div className="py-1">
                <Link
                  href="/settings"
                  onClick={() => setUserMenuOpen(false)}
                  className="w-full text-left px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-400" />
                  <span>Profile & Settings</span>
                </Link>

                <Link
                  href="/settings"
                  onClick={() => setUserMenuOpen(false)}
                  className="w-full text-left px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                >
                  <Key className="w-3.5 h-3.5 text-slate-400" />
                  <span>API Tokens & Webhooks</span>
                </Link>

                <a
                  href="http://localhost:8000/docs"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setUserMenuOpen(false)}
                  className="w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                    <span>Swagger API Docs</span>
                  </span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              </div>

              <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3.5 py-2 flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
