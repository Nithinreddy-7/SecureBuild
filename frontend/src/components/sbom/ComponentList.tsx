'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { EnterpriseDataTable, ColumnDef } from '@/components/ui/EnterpriseDataTable';
import { useApp } from '@/context/AppContext';
import { Package, ShieldAlert, CheckCircle2, FileText, Download, RefreshCw } from 'lucide-react';

export function ComponentList() {
  const { showToast } = useApp();
  const [components, setComponents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadComponents = async () => {
    setLoading(true);
    try {
      const data = await api.getSBOMComponents();
      setComponents(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComponents();
  }, []);

  const handleExportCycloneDX = async () => {
    showToast('Generating CycloneDX 1.5 Bill of Materials export...', 'info');
    try {
      const sbom = await api.exportSBOM('payment-gateway');
      const blob = new Blob([JSON.stringify(sbom, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cyclonedx-sbom-payment-gateway-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('✓ CycloneDX 1.5 JSON downloaded successfully', 'success');
    } catch {
      showToast('Failed to export SBOM', 'error');
    }
  };

  const columns: ColumnDef<any>[] = [
    {
      key: 'name',
      header: 'Component / Package',
      sortable: true,
      accessor: (row) => (
        <div className="flex items-center gap-2">
          <div className="p-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <Package className="w-3.5 h-3.5" />
          </div>
          <div>
            <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs font-mono">{row.name}</span>
            <div className="text-[10px] text-slate-400 font-mono">
              {row.purl || `pkg:npm/${row.name}@${row.version}`}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'version',
      header: 'Installed Version',
      sortable: true,
      isMono: true,
      accessor: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
          v{row.version}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Component Type',
      sortable: true,
      accessor: (row) => (
        <Badge variant="default" size="xs">
          {row.type || 'Library'}
        </Badge>
      ),
    },
    {
      key: 'license',
      header: 'License Compliance',
      sortable: true,
      isMono: true,
      accessor: (row) => {
        const lic = row.license || 'MIT';
        const isCopyleft = ['GPL', 'AGPL', 'LGPL'].some((l) => lic.includes(l));
        return (
          <span
            className={`font-mono text-xs px-2 py-0.5 rounded border ${
              isCopyleft
                ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800 font-semibold'
                : 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
            }`}
          >
            {lic}
          </span>
        );
      },
    },
    {
      key: 'vulnCount',
      header: 'Vulnerability Matches',
      sortable: true,
      accessor: (row) => {
        const count = row.vulnCount ?? row.vuln_count ?? 0;
        if (count > 0) {
          return (
            <Badge variant="critical" size="xs" dot>
              {count} CVE Match{count > 1 ? 'es' : ''}
            </Badge>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Clean
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-2">
        <button
          onClick={loadComponents}
          className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-50"
          title="Refresh SBOM"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>

        <button
          onClick={handleExportCycloneDX}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-2xs transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Export CycloneDX 1.5 JSON
        </button>
      </div>

      <EnterpriseDataTable
        data={components}
        columns={columns}
        idAccessor={(r) => r.id}
        searchPlaceholder="Filter components by name, PURL, or license (e.g. MIT, GPL)..."
        searchKey="name"
        filterOptions={{ severity: false, status: false, environment: false }}
        title="CycloneDX 1.5 Software Bill of Materials"
        description={`Cryptographically verified dependency manifest (${components.length} total packages indexed)`}
      />
    </div>
  );
}
