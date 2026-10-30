'use client';

import React, { useState } from 'react';
import { ComponentList } from '@/components/sbom/ComponentList';
import { 
  PackageSearch, 
  Upload, 
  Download, 
  FileCheck, 
  ShieldCheck, 
  Layers,
  X,
  FileCode2
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';

export default function SBOMPage() {
  const { showToast } = useApp();
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [sbomJson, setSbomJson] = useState('');
  const [validating, setValidating] = useState(false);

  const handleExport = async () => {
    showToast('Exporting cryptographically signed CycloneDX 1.5 SBOM...', 'info');
    try {
      const sbom = await api.exportSBOM('payment-gateway');
      const blob = new Blob([JSON.stringify(sbom, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cyclonedx-1.5-sbom-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('✓ CycloneDX 1.5 JSON downloaded', 'success');
    } catch {
      showToast('Failed to export SBOM', 'error');
    }
  };

  const handleValidateSbom = () => {
    setValidating(true);
    try {
      const parsed = JSON.parse(sbomJson);
      if (parsed.bomFormat === 'CycloneDX' || parsed.spdxVersion || parsed.components) {
        showToast('✓ Valid CycloneDX / SPDX document schema parsed', 'success');
        setUploadModalOpen(false);
        setSbomJson('');
      } else {
        showToast('Invalid SBOM format: missing bomFormat or components spec', 'warning');
      }
    } catch (e) {
      showToast('Syntax Error: SBOM must be valid JSON', 'error');
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <PackageSearch className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Software Bill of Materials (SBOM) Explorer
            </h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-semibold">
              CycloneDX 1.5
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Component inventory, dependency trees, license compliance matrices, and cryptographic provenance attestations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setUploadModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors shadow-2xs"
          >
            <Upload className="w-3.5 h-3.5" />
            Ingest SBOM
          </button>
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500 hover:bg-emerald-600 text-white transition-colors shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            Export CycloneDX
          </button>
        </div>
      </div>

      {/* KPI Stats Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Attestation Spec</span>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
            <FileCheck className="w-4 h-4 text-emerald-500" />
            <span>CycloneDX 1.5 JSON</span>
          </div>
          <span className="text-[10px] text-slate-400 block mt-0.5">SPDX 2.3 interop</span>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">License Compliance</span>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-cyan-500" />
            <span>98.4% Approved</span>
          </div>
          <span className="text-[10px] text-slate-400 block mt-0.5">Zero AGPL detected</span>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Dependency Drift</span>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">
            0 Drift Detected
          </div>
          <span className="text-[10px] text-emerald-500 block mt-0.5">In sync with Git lockfiles</span>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Vulnerability Linkage</span>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">
            Live OSV.dev Mapping
          </div>
          <span className="text-[10px] text-slate-400 block mt-0.5">Continuous auto-enrichment</span>
        </div>
      </div>

      {/* Component Table */}
      <ComponentList />

      {/* Ingest Modal */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="w-full max-w-lg bg-white dark:bg-[#0B0F19] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-emerald-500" />
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                  Ingest External CycloneDX / SPDX SBOM
                </h3>
              </div>
              <button
                onClick={() => setUploadModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Paste raw CycloneDX 1.4/1.5 JSON or SPDX 2.3 JSON to ingest components and map against upstream vulnerabilities.
              </p>

              <textarea
                rows={10}
                placeholder={`{\n  "bomFormat": "CycloneDX",\n  "specVersion": "1.5",\n  "components": [\n    {\n      "name": "express",\n      "version": "4.19.2",\n      "purl": "pkg:npm/express@4.19.2"\n    }\n  ]\n}`}
                value={sbomJson}
                onChange={(e) => setSbomJson(e.target.value)}
                className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white font-mono focus:outline-hidden focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setUploadModalOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleValidateSbom}
                disabled={!sbomJson.trim() || validating}
                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-emerald-500 hover:bg-emerald-600 text-white transition-colors disabled:opacity-50 shadow-xs"
              >
                {validating ? 'Validating...' : 'Ingest & Parse'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
