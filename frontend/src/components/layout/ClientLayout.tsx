'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AppProvider } from '@/context/AppContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { CommandPalette } from '@/components/search/CommandPalette';

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === '/login';

  return (
    <AppProvider>
      <CommandPalette />
      {isLoginPage ? (
        <main className="min-h-screen bg-[#f8fafc] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-50">
          {children}
        </main>
      ) : (
        <div className="flex h-screen overflow-hidden bg-[#f8fafc] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-50 transition-colors">
          {/* Fixed Dark Enterprise Sidebar */}
          <Sidebar />

          {/* Dynamic Content Canvas */}
          <div className="flex-1 flex flex-col ml-60 min-w-0 h-screen overflow-hidden bg-[#f8fafc] dark:bg-[#0B0F19]">
            <Header />
            <main className="flex-1 overflow-y-auto px-7 py-6">
              <div className="max-w-7xl mx-auto space-y-6">
                {children}
              </div>
            </main>
          </div>
        </div>
      )}
    </AppProvider>
  );
}
