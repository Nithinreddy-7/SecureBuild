'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Search, 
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
  X,
  ShieldAlert,
  FileCode2,
  Radar,
  Radio,
  Puzzle,
  ScrollText,
  Users2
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

  const navigateTo = (path: string) => {
    setIsCommandPaletteOpen(false);
    router.push(path);
  };

  const allItems: PaletteItem[] = useMemo(() => [
    // Pages
    { id: 'p-dash', title: 'Security Command Center', category: 'Pages', subtitle: 'Global security posture & telemetry', icon: LayoutDashboard, action: () => navigateTo('/dashboard') },
    { id: 'p-apps', title: 'Applications Directory', category: 'Pages', subtitle: 'Manage monitored microservices & repos', icon: AppWindow, action: () => navigateTo('/applications') },
    { id: 'p-vulns', title: 'Vulnerabilities & CVEs', category: 'Pages', subtitle: 'Triage CVSS scores, CISA KEV & exploits', icon: AlertTriangle, action: () => navigateTo('/vulnerabilities') },
    { id: 'p-scans', title: 'Security Scanning Center', category: 'Pages', subtitle: 'Orchestrate Semgrep, Gitleaks, Grype & Trivy', icon: Activity, action: () => navigateTo('/scans') },
    { id: 'p-sbom', title: 'SBOM Explorer', category: 'Pages', subtitle: 'CycloneDX 1.5 bill of materials & licenses', icon: PackageSearch, action: () => navigateTo('/sbom') },
    { id: 'p-surface', title: 'Attack Surface Intelligence', category: 'Pages', subtitle: 'Inspect exposed ports, endpoints & mesh', icon: Radar, action: () => navigateTo('/attack-surface') },
    { id: 'p-pipe', title: 'CI/CD Pipelines & Gates', category: 'Pages', subtitle: 'GitLab CI & Jenkins 10-stage steppers', icon: GitCommit, action: () => navigateTo('/pipelines') },
    { id: 'p-gates', title: 'Security Gate Admission Control', category: 'Pages', subtitle: 'Fail-closed OPA admission evaluation', icon: ShieldAlert, action: () => navigateTo('/gates') },
    { id: 'p-policies', title: 'OPA Policy Management', category: 'Pages', subtitle: 'Enforce security-gates.rego thresholds', icon: FileCode2, action: () => navigateTo('/policies') },
    { id: 'p-rem', title: 'Remediation Workflow Hub', category: 'Pages', subtitle: 'Automated package upgrades & validation', icon: Wrench, action: () => navigateTo('/remediation') },
    { id: 'p-monitor', title: 'Continuous Monitoring & Feeds', category: 'Pages', subtitle: 'Live OSV.dev, NVD & GHSA intelligence', icon: Radio, action: () => navigateTo('/monitoring') },
    { id: 'p-intg', title: 'Integrations Marketplace', category: 'Pages', subtitle: 'Manage GitHub, GitLab, Jenkins & CLI engines', icon: Puzzle, action: () => navigateTo('/integrations') },
    { id: 'p-audit', title: 'Immutable Audit Logs', category: 'Pages', subtitle: 'Full administrative event trail', icon: ScrollText, action: () => navigateTo('/audit-logs') },
    { id: 'p-team', title: 'Team & Access Control (RBAC)', category: 'Pages', subtitle: 'Manage roles and organizational members', icon: Users2, action: () => navigateTo('/team') },
    { id: 'p-set', title: 'Workspace Settings', category: 'Pages', subtitle: 'API tokens, notification webhooks & preferences', icon: Settings, action: () => navigateTo('/settings') },

    // Quick Actions
    { id: 'a-theme', title: theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme', category: 'Quick Actions', subtitle: 'Toggle UI color theme', icon: theme === 'dark' ? Sun : Moon, action: () => { toggleTheme(); setIsCommandPaletteOpen(false); } },
    { id: 'a-scan', title: 'Execute Multi-Engine Security Scan', category: 'Quick Actions', subtitle: 'Dispatch automated scanners across all services', icon: Play, action: () => navigateTo('/scans?action=new') },

    // Apps
    ...mockApplications.map(app => ({
      id: `app-${app.id}`,
      title: app.name,
      category: 'Applications' as const,
      subtitle: `${app.environment} • ${app.language} • Risk Score: ${app.riskScore}/100`,
      icon: AppWindow,
      action: () => navigateTo(`/applications/${app.id}`)
    })),

    // CVEs
    ...mockVulnerabilities.map(v => ({
      id: `cve-${v.id}`,
      title: v.cveId,
      category: 'CVE Vulnerabilities' as const,
      subtitle: `${v.severity} (CVSS ${v.cvss}) - ${v.title.slice(0, 48)}...`,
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
        setSelectedIndex(prev => (prev + 1) % (filteredItems.length || 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + filteredItems.length) % (filteredItems.length || 1));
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
    <div 
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/60 backdrop-blur-xs animate-fadeIn"
      onClick={() => setIsCommandPaletteOpen(false)}
    >
      <div 
        className="w-full max-w-xl bg-white dark:bg-[#0E1424] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden transition-all"
        onClick={e => e.stopPropagation()}
      >
        {/* Search input header */}
        <div className="flex items-center px-4 py-3 border-b border-slate-100 dark:border-slate-800 gap-3">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            placeholder="Type a command, page, CVE, or application..."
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
            <div className="py-8 text-center text-xs text-slate-400">
              No matching commands or entities found for "{query}"
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              const IconComp = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors text-xs ${
                    isSelected 
                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/25' 
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <IconComp className={`w-4 h-4 shrink-0 ${isSelected ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <div className="truncate">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">{item.title}</div>
                      {item.subtitle && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</div>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0 ml-2">
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="flex items-center justify-between px-4 py-2 bg-slate-50 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 font-mono">
          <div className="flex items-center gap-2">
            <span>Use ↑↓ to navigate</span>
            <span>•</span>
            <span>↵ to select</span>
          </div>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
