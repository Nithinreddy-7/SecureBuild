'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AppProvider, useApp } from '@/context/AppContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { CommandPalette } from '@/components/search/CommandPalette';
import { cn } from '@/lib/utils';
import { ShieldCheck, Loader2 } from 'lucide-react';

function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === '/login';
  const { sidebarCollapsed, isAuthenticated, isAuthLoading } = useApp();

  useEffect(() => {
    if (isAuthLoading) return;

    if (!isAuthenticated && !isLoginPage) {
      router.replace('/login');
    } else if (isAuthenticated && isLoginPage) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, isAuthLoading, isLoginPage, router]);

  // Loading state while verifying authentication session
  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900 text-slate-100">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xl shadow-blue-500/30 animate-pulse">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
            <span>Validating SecOps Session...</span>
          </div>
        </div>
      </div>
    );
  }

  // If unauthenticated and on a protected page, render loader while redirecting
  if (!isAuthenticated && !isLoginPage) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900 text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          <span className="text-xs font-mono text-slate-400">Redirecting to login...</span>
        </div>
      </div>
    );
  }

  // If authenticated and on login page, render loader while redirecting to dashboard
  if (isAuthenticated && isLoginPage) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900 text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          <span className="text-xs font-mono text-slate-400">Redirecting to dashboard...</span>
        </div>
      </div>
    );
  }

  if (isLoginPage) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-[#070A11] text-slate-900 dark:text-slate-50">
        {children}
      </main>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-[#080C14] text-slate-900 dark:text-slate-50 transition-colors">
      <Sidebar />
      <div 
        className={cn(
          "flex-1 flex flex-col min-w-0 h-screen overflow-hidden transition-all duration-200 ease-out-expo bg-slate-50 dark:bg-[#080C14]",
          sidebarCollapsed ? "ml-16" : "ml-64"
        )}
      >
        <Header />
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 py-6">
          <div className="max-w-7xl mx-auto space-y-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <CommandPalette />
      <LayoutShell>{children}</LayoutShell>
    </AppProvider>
  );
}
