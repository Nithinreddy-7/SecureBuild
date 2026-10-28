'use client';

import React, { useState } from 'react';
import { mockBlastRadiusData } from '@/lib/mock-data';
import { Badge } from '@/components/ui/Badge';
import { 
  Network, 
  Flame, 
  Layers, 
  Server, 
  Database, 
  Globe, 
  ArrowRight, 
  Sparkles, 
  ShieldAlert, 
  ExternalLink,
  GitBranch,
  Radio
} from 'lucide-react';

interface BlastRadiusVisualizerProps {
  onOpenRemediation?: (data: any) => void;
}

export function BlastRadiusVisualizer({ onOpenRemediation }: BlastRadiusVisualizerProps) {
  const [selectedPkgId, setSelectedPkgId] = useState(mockBlastRadiusData.vulnerablePackages[0].id);

  const activePkg = mockBlastRadiusData.vulnerablePackages.find(p => p.id === selectedPkgId) || mockBlastRadiusData.vulnerablePackages[0];

  return (
    <div className="space-y-4">
      {/* Top Package Selector Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {mockBlastRadiusData.vulnerablePackages.map((pkg) => (
            <button
              key={pkg.id}
              onClick={() => setSelectedPkgId(pkg.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold font-mono transition-all ${
                selectedPkgId === pkg.id
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <span>{pkg.name}@{pkg.version}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                pkg.severity === 'Critical' 
                  ? 'bg-red-500/20 text-red-200' 
                  : 'bg-orange-500/20 text-orange-200'
              }`}>
                {pkg.cveId}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-slate-400">Blast Radius Score:</span>
          <span className="px-2 py-0.5 rounded font-mono font-bold text-xs bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900">
            {activePkg.blastScore} / 100
          </span>
        </div>
      </div>

      {/* Visual Cascade Grid / Flowchart */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50/60 dark:bg-slate-950/40 border border-slate-200/90 dark:border-slate-800">
        {/* Column 1: Vulnerable Dependency Core */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
            <span>1. Vulnerable Origin</span>
          </div>

          <div className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border-2 border-rose-500/60 shadow-xs space-y-2">
            <div className="flex items-start justify-between gap-1">
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                {activePkg.name}
              </span>
              <Badge variant="critical" size="xs">
                {activePkg.cveId}
              </Badge>
            </div>

            <div className="text-[11px] font-mono text-slate-500 space-y-1">
              <div className="flex justify-between">
                <span>CVSS v3.1:</span>
                <span className="font-bold text-red-600 dark:text-red-400">{activePkg.cvss}</span>
              </div>
              <div className="flex justify-between">
                <span>EPSS Threat:</span>
                <span className="font-bold text-rose-600 dark:text-rose-400 flex items-center gap-0.5">
                  <Flame className="w-3 h-3 text-rose-500" /> {activePkg.epss}
                </span>
              </div>
              {activePkg.cisaKev && (
                <div className="pt-1">
                  <Badge variant="kev" size="xs">
                    CISA Known Exploited
                  </Badge>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Column 2: Cascading Microservices */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            <Server className="w-3.5 h-3.5 text-blue-500" />
            <span>2. Affected Services ({activePkg.affectedMicroservices.length})</span>
          </div>

          <div className="space-y-2">
            {activePkg.affectedMicroservices.map((svc) => (
              <div
                key={svc}
                className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white flex items-center justify-between shadow-2xs"
              >
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                  <span className="truncate">{svc}</span>
                </div>
                <Badge variant="prod" size="xs">Prod</Badge>
              </div>
            ))}
          </div>
        </div>

        {/* Column 3: Ingress / Internet-Facing Attack Surface */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            <Globe className="w-3.5 h-3.5 text-purple-500" />
            <span>3. Ingress Endpoints</span>
          </div>

          <div className="space-y-2">
            {activePkg.ingressPoints.map((endpoint) => (
              <div
                key={endpoint}
                className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 font-mono shadow-2xs flex items-center justify-between"
              >
                <span className="truncate text-[11px] text-purple-700 dark:text-purple-300 font-semibold">
                  {endpoint}
                </span>
                <span className="text-[10px] text-rose-600 bg-rose-50 dark:bg-rose-950/60 px-1 py-0.2 rounded border border-rose-200 dark:border-rose-900">
                  Exposed
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Column 4: Impacted Storage Layer */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            <Database className="w-3.5 h-3.5 text-emerald-500" />
            <span>4. Backing Data Stores</span>
          </div>

          <div className="space-y-2">
            {activePkg.datastores.map((db) => (
              <div
                key={db}
                className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 font-medium shadow-2xs flex items-center gap-2"
              >
                <Database className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span className="truncate">{db}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200 font-medium">
          <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <span>Remediating <strong className="font-mono">{activePkg.name}</strong> will neutralize blast radius across {activePkg.affectedMicroservices.length} services and {activePkg.ingressPoints.length} public ingress routes.</span>
        </div>

        <button
          onClick={() => onOpenRemediation && onOpenRemediation({
            cveId: activePkg.cveId,
            app: activePkg.affectedMicroservices[0],
            component: activePkg.name,
            currentVersion: activePkg.version,
            recommendedVersion: activePkg.version === '2.14.1' ? '2.17.1' : '14.5',
            epss: activePkg.epss === '97.6%' ? 0.976 : 0.942,
            cisaKev: activePkg.cisaKev
          })}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-2xs transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Auto-Generate PR & Test Patch
        </button>
      </div>
    </div>
  );
}
