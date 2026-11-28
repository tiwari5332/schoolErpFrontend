import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, FileSpreadsheet, FileText, Table, Loader2 } from 'lucide-react';
import { exportReport, ExportReportOptions } from './exportService';

interface ExportMenuProps {
  getExportOptions: () => Omit<ExportReportOptions, 'format'>;
  buttonLabel?: string;
  variant?: 'outline' | 'default' | 'ghost';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export function ExportMenu({
  getExportOptions,
  buttonLabel = 'Export',
  variant = 'outline',
  size = 'sm',
}: ExportMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState<string | null>(null);

  const handleExport = async (format: 'xlsx' | 'pdf' | 'csv') => {
    try {
      setIsExporting(format);
      const options = getExportOptions();
      await exportReport({
        ...options,
        format,
      });
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setIsExporting(null);
      setIsOpen(false);
    }
  };

  return (
    <div className="relative inline-block text-left">
      <Button
        variant={variant}
        size={size}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 font-medium border-slate-200 text-slate-700 hover:bg-slate-50"
      >
        {isExporting ? (
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
        ) : (
          <Download className="h-4 w-4 text-slate-500" />
        )}
        <span>{buttonLabel}</span>
      </Button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-48 rounded-xl shadow-lg bg-white ring-1 ring-black/5 z-50 py-1.5 border border-slate-100 animate-in fade-in-50 zoom-in-95">
            <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 border-b border-slate-100">
              Export format
            </div>
            <button
              onClick={() => handleExport('xlsx')}
              disabled={Boolean(isExporting)}
              className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2.5 transition-colors disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span>Excel (.xlsx)</span>
            </button>
            <button
              onClick={() => handleExport('pdf')}
              disabled={Boolean(isExporting)}
              className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2.5 transition-colors disabled:opacity-50"
            >
              <FileText className="h-4 w-4 text-rose-600" />
              <span>PDF Document</span>
            </button>
            <button
              onClick={() => handleExport('csv')}
              disabled={Boolean(isExporting)}
              className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2.5 transition-colors disabled:opacity-50"
            >
              <Table className="h-4 w-4 text-blue-600" />
              <span>CSV (Comma Separated)</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

