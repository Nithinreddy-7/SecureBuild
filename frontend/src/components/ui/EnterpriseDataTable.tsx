'use client';

import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  CheckSquare, 
  Square, 
  MinusSquare, 
  Download, 
  Ticket, 
  ShieldAlert, 
  RefreshCw, 
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { Badge, BadgeVariant } from './Badge';

export interface ColumnDef<T> {
  key: string;
  header: string;
  accessor?: (row: T) => React.ReactNode;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  width?: string;
  isMono?: boolean;
}

interface EnterpriseDataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  idAccessor: (row: T) => string;
  searchPlaceholder?: string;
  searchKey?: keyof T | ((row: T) => string);
  filterOptions?: {
    severity?: boolean;
    status?: boolean;
    environment?: boolean;
  };
  onRowClick?: (row: T) => void;
  onBulkAction?: (action: string, selectedIds: string[]) => void;
  title?: string;
  description?: string;
  defaultPageSize?: number;
}

export function EnterpriseDataTable<T extends Record<string, any>>({
  data,
  columns,
  idAccessor,
  searchPlaceholder = 'Search records...',
  searchKey,
  filterOptions = { severity: true, status: true },
  onRowClick,
  onBulkAction,
  title,
  description,
  defaultPageSize = 10,
}: EnterpriseDataTableProps<T>) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedEnv, setSelectedEnv] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Filter Logic
  const filteredData = useMemo(() => {
    return data.filter((row) => {
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        let matches = false;
        if (typeof searchKey === 'function') {
          matches = searchKey(row).toLowerCase().includes(term);
        } else if (searchKey && row[searchKey]) {
          matches = String(row[searchKey]).toLowerCase().includes(term);
        } else {
          matches = Object.values(row).some(
            val => typeof val === 'string' && val.toLowerCase().includes(term)
          );
        }
        if (!matches) return false;
      }

      if (selectedSeverity !== 'ALL') {
        const sev = row.severity || row.severityLevel;
        if (String(sev).toUpperCase() !== selectedSeverity.toUpperCase()) return false;
      }

      if (selectedStatus !== 'ALL') {
        const st = row.status;
        if (String(st).toUpperCase() !== selectedStatus.toUpperCase()) return false;
      }

      if (selectedEnv !== 'ALL') {
        const env = row.environment || row.appEnv;
        if (String(env).toUpperCase() !== selectedEnv.toUpperCase()) return false;
      }

      return true;
    });
  }, [data, searchTerm, selectedSeverity, selectedStatus, selectedEnv, searchKey]);

  // Sort Logic
  const sortedData = useMemo(() => {
    if (!sortKey) return filteredData;
    return [...filteredData].sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];

      if (valA === valB) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortOrder === 'asc' ? valA - valB : valB - valA;
      }
      return sortOrder === 'asc'
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });
  }, [filteredData, sortKey, sortOrder]);

  const totalPages = Math.ceil(sortedData.length / defaultPageSize) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * defaultPageSize;
    return sortedData.slice(start, start + defaultPageSize);
  }, [sortedData, currentPage, defaultPageSize]);

  const allCurrentSelected = paginatedData.length > 0 && paginatedData.every(r => selectedIds.has(idAccessor(r)));
  const someCurrentSelected = paginatedData.some(r => selectedIds.has(idAccessor(r))) && !allCurrentSelected;

  const handleSelectAllToggle = () => {
    const next = new Set(selectedIds);
    if (allCurrentSelected) {
      paginatedData.forEach(r => next.delete(idAccessor(r)));
    } else {
      paginatedData.forEach(r => next.add(idAccessor(r)));
    }
    setSelectedIds(next);
  };

  const handleRowSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleSort = (key: string) => {
    if (sortKey === key) {
      if (sortOrder === 'asc') setSortOrder('desc');
      else {
        setSortKey(null);
        setSortOrder('asc');
      }
    } else {
      setSortKey(key);
      setSortOrder('asc');
    }
  };

  const triggerBulkAction = (action: string) => {
    const ids = Array.from(selectedIds);
    if (onBulkAction) {
      onBulkAction(action, ids);
    } else {
      const count = ids.length;
      setActionFeedback(`✓ ${action} triggered for ${count} selected record${count > 1 ? 's' : ''}`);
      setTimeout(() => setActionFeedback(null), 4000);
    }
    setSelectedIds(new Set());
  };

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800/90 shadow-[0_1px_3px_0_rgba(15,23,42,0.05)] dark:shadow-none overflow-hidden transition-colors">
      {/* Table Action Bar */}
      <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3">
        {(title || description) && (
          <div className="flex items-center justify-between">
            <div>
              {title && <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">{title}</h3>}
              {description && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>}
            </div>
            <div className="text-xs font-mono text-slate-400 dark:text-slate-500">
              Showing {sortedData.length} records
            </div>
          </div>
        )}

        {/* Filter Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-[280px]">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-8 py-1.5 text-xs bg-slate-50/75 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-850 transition-colors"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {filterOptions.severity && (
              <select
                value={selectedSeverity}
                onChange={(e) => {
                  setSelectedSeverity(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-2.5 py-1.5 text-xs bg-slate-50/75 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="ALL">Severity: All</option>
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            )}

            {filterOptions.status && (
              <select
                value={selectedStatus}
                onChange={(e) => {
                  setSelectedStatus(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-2.5 py-1.5 text-xs bg-slate-50/75 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="ALL">Status: All</option>
                <option value="NEW">New</option>
                <option value="IN PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
                <option value="ACTIVE">Active</option>
              </select>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => triggerBulkAction("Export Report")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 rounded-lg transition-colors shadow-2xs"
            >
              <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {actionFeedback && (
          <div className="flex items-center justify-between px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs text-emerald-800 dark:text-emerald-300 animate-fadeIn">
            <span className="font-medium flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {actionFeedback}
            </span>
            <button onClick={() => setActionFeedback(null)} className="text-emerald-700 hover:text-emerald-900">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Floating Bulk Action Bar */}
        {selectedIds.size > 0 && (
          <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900 dark:bg-slate-800 text-white rounded-lg shadow-md animate-slideDown border border-slate-700">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-semibold px-2 py-0.5 bg-blue-500 rounded-full">
                {selectedIds.size} selected
              </span>
              <span className="text-xs text-slate-300">
                Bulk operations ready to execute
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => triggerBulkAction("Jira Issue Creation")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors"
              >
                <Ticket className="w-3.5 h-3.5" />
                Create Jira Tickets
              </button>
              <button
                onClick={() => triggerBulkAction("SLA Exception / Suppress")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 text-slate-200 border border-slate-600 rounded-md transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Suppress (30d)
              </button>
              <button
                onClick={() => triggerBulkAction("Automated Fix PR")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Trigger Auto-PR
              </button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="p-1 text-slate-400 hover:text-white"
                title="Clear selection"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Table Structure (Enterprise High Density) */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50/90 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold select-none">
              <th className="w-10 px-3.5 py-2.5 text-center">
                <button
                  onClick={handleSelectAllToggle}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 focus:outline-none"
                >
                  {allCurrentSelected ? (
                    <CheckSquare className="w-4 h-4 text-blue-600" />
                  ) : someCurrentSelected ? (
                    <MinusSquare className="w-4 h-4 text-blue-600" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>
              </th>

              {columns.map((col) => {
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    style={{ width: col.width }}
                    className={`px-3.5 py-2.5 font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] ${
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                    } ${col.sortable ? 'cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors' : ''}`}
                    onClick={() => col.sortable && handleSort(col.key)}
                  >
                    <div className={`inline-flex items-center gap-1.5 ${col.align === 'right' ? 'justify-end' : ''}`}>
                      <span>{col.header}</span>
                      {col.sortable && (
                        <span className="text-slate-400">
                          {isSorted ? (
                            sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-blue-600" /> : <ArrowDown className="w-3 h-3 text-blue-600" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-40 hover:opacity-100" />
                          )}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
            {paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="py-12 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Filter className="w-8 h-8 text-slate-300 dark:text-slate-600 stroke-[1.5]" />
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-400">No records match the active criteria</p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedData.map((row) => {
                const id = idAccessor(row);
                const isSelected = selectedIds.has(id);

                return (
                  <tr
                    key={id}
                    onClick={() => onRowClick && onRowClick(row)}
                    className={`group transition-colors ${
                      isSelected
                        ? 'bg-blue-50/60 dark:bg-blue-950/40 hover:bg-blue-50 dark:hover:bg-blue-950/60'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                    } ${onRowClick ? 'cursor-pointer' : ''}`}
                  >
                    <td className="w-10 px-3.5 py-2.5 text-center" onClick={(e) => handleRowSelect(id, e)}>
                      <button className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 focus:outline-none">
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-blue-600" />
                        ) : (
                          <Square className="w-4 h-4 group-hover:text-slate-500" />
                        )}
                      </button>
                    </td>

                    {columns.map((col) => {
                      const value = col.accessor ? col.accessor(row) : row[col.key];
                      return (
                        <td
                          key={col.key}
                          className={`px-3.5 py-2.5 align-middle ${
                            col.isMono ? 'font-mono text-[11px]' : ''
                          } ${
                            col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                          }`}
                        >
                          {value}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div>
          Showing{' '}
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {sortedData.length > 0 ? (currentPage - 1) * defaultPageSize + 1 : 0}
          </span>{' '}
          to{' '}
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {Math.min(currentPage * defaultPageSize, sortedData.length)}
          </span>{' '}
          of <span className="font-semibold text-slate-800 dark:text-slate-200">{sortedData.length}</span> results
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
            disabled={currentPage === 1}
            className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2 font-mono text-[11px] text-slate-700 dark:text-slate-300">
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
