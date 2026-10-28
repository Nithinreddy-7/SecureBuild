'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Search, 
  Command, 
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
  Play, 
  ArrowRight,
  X
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { mockApplications, mockVulnerabilities } from '@/lib/mock-data';

interface PaletteItem {
  id: string;
  title: string;
  category: 'Pages' | 'Quick Actions' | 'Applications' | 'CVE Vulnerabilities';
  subtitle?: string;
  icon: React.ElementType;
  action: () => void;
}

export function CommandPalette() {
  const router = useRouter();
  const { isCommandPaletteOpen, setIsCommandPaletteOpen, toggleTheme, theme } = useApp();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Close on navigation
  const navigateTo = (path: string) => {
    setIsCommandPaletteOpen(false);
    router.push(path);
  };

  const allItems: PaletteItem[] = useMemo(() => [
    // Pages
    { id: 'p-dash', title: 'Dashboard Overview', category: 'Pages', subtitle: 'View KPIs, threat graphs, and top risks', icon: LayoutDashboard, action: () => navigateTo('/dashboard') },
    { id: 'p-apps', title: 'Applications Catalog', category: 'Pages', subtitle: 'View all monitored software assets', icon: AppWindow, action: () => navigateTo('/applications') },
    { id: 'p-vulns', title: 'Vulnerabilities & CVEs', category: 'Pages', subtitle: 'Inspect active threat intelligence', icon: AlertTriangle, action: () => navigateTo('/vulnerabilities') },
    { id: 'p-scans', title: 'Security Scans', category: 'Pages', subtitle: 'Run SAST, container, and secret audits', icon: Activity, action: () => navigateTo('/scans') },
    { id: 'p-sbom', title: 'SBOM Explorer', category: 'Pages', subtitle: 'Search CycloneDX 1.5 software components', icon: PackageSearch, action: () => navigateTo('/sbom') },
    { id: 'p-rem', title: 'Remediation Hub', category: 'Pages', subtitle: 'Triage automated patch PR workflows', icon: Wrench, action: () => navigateTo('/remediation') },
    { id: 'p-pipe', title: 'CI/CD Pipelines', category: 'Pages', subtitle: 'Inspect Jenkins & GitLab security gates', icon: GitCommit, action: () => navigateTo('/pipelines') },
    { id: 'p-set', title: 'Profile & Settings', category: 'Pages', subtitle: 'Account preferences, API keys, and team', icon: Settings, action: () => navigateTo('/settings') },

    // Quick Actions
    { id: 'a-theme', title: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode', category: 'Quick Actions', subtitle: 'Toggle application color scheme', icon: theme === 'dark' ? Sun : Moon, action: () => { toggleTheme(); setIsCommandPaletteOpen(false); } },
    { id: 'a-scan', title: 'Trigger Cluster Security Scan', category: 'Quick Actions', subtitle: 'Run automated scanners on all repositories', icon: Play, action: () => { navigateTo('/scans'); } },

    // Apps
    ...mockApplications.map(app => ({
      id: `app-${app.id}`,
      title: app.name,
      category: 'Applications' as const,
      subtitle: `${app.environment} • ${app.language} • Risk: ${app.riskScore}/100`,
      icon: AppWindow,
      action: () => navigateTo(`/applications/${app.id}`)
    })),

    // CVEs
    ...mockVulnerabilities.map(v => ({
      id: `cve-${v.id}`,
      title: v.cveId,
      category: 'CVE Vulnerabilities' as const,
      subtitle: `${v.severity} (CVSS ${v.cvss}) - ${v.title.slice(0, 45)}...`,
      icon: AlertTriangle,
      action: () => navigateTo(`/vulnerabilities/${v.cveId}`)
    }))
  ], [theme]);

  const filteredItems = useMemo(() => {
    if (!query.trim()) return allItems.slice(0, 10);
    const q = query.toLowerCase();
    return allItems.filter(item => 
      item.title.toLowerCase().includes(q) || 
      (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
      item.category.toLowerCase().includes(q)
    ).slice(0, 12);
  }, [allItems, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keyboard navigation within palette
  useEffect(() => {
    if (!isCommandPaletteOpen) return;

    const handleKeyNav = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % filteredItems.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + filteredItems.length) % filteredItems.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredItems[selectedIndex]) {
          filteredItems[selectedIndex].action();
        }
      }
    };

    window.addEventListener('keydown', handleKeyNav);
    return () => window.removeEventListener('keydown', handleKeyNav);
  }, [isCommandPaletteOpen, filteredItems, selectedIndex]);

  if (!isCommandPaletteOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-950/60 backdrop-blur-xs animate-fadeIn">
      <div 
        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden transition-all"
        onClick={e => e.stopPropagation()}
      >
        {/* Search input header */}
        <div className="flex items-center px-4 py-3 border-b border-slate-100 dark:border-slate-800 gap-3">
          <Search className="w-5 h-5 text-slate-400 dark:text-slate-500 shrink-0" />
          <input
            type="text"
            autoFocus
            placeholder="Search pages, CVEs, apps, or actions..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button 
            onClick={() => setIsCommandPaletteOpen(false)}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results list */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 dark:text-slate-500">
              No results found for "{query}"
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              const Icon = item.icon;

              return (
                <div
                  key={item.id}
                  onClick={() => item.action()}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                    isSelected 
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100' 
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`p-1.5 rounded-md ${
                      isSelected 
                        ? 'bg-blue-600 text-white' 
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}>
                      <Icon className="w-4 h-4 shrink-0" />
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-semibold flex items-center gap-2">
                        <span className="truncate">{item.title}</span>
                        <span className="text-[10px] font-normal px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                          {item.category}
                        </span>
                      </div>
                      {item.subtitle && (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5 font-mono">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </div>

                  <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-blue-600 dark:text-blue-400 opacity-100' : 'opacity-0'}`} />
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 text-[11px] text-slate-400 flex items-center justify-between font-mono">
          <div className="flex items-center gap-2">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
            <span>ESC Close</span>
          </div>
          <span className="text-[10px]">SecureBuild Palette</span>
        </div>
      </div>
    </div>
  );
}
