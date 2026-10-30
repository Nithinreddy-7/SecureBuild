'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AppProvider, useApp } from '@/context/AppContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { CommandPalette } from '@/components/search/CommandPalette';
import { cn } from '@/lib/utils';

function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === '/login';
  const { sidebarCollapsed } = useApp();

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
