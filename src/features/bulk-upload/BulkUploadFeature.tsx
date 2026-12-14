import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  Download,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  Layers,
  GraduationCap,
  Users,
  Wallet,
  Award,
  Sparkles,
} from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { BULK_CONFIGS, downloadBulkTemplate, EntityUploadConfig } from './bulkUploadTemplates';
import httpClient from '@/api/httpClient';
import { exportReport } from '@/core/export/exportService';
import { toast } from '@/components/ui/Toast';

const ICON_MAP: Record<string, React.ElementType> = {
  GraduationCap,
  Users,
  Wallet,
  Award,
};

interface ParsedRow {
  rowIndex: number;
  data: Record<string, any>;
  errors: Record<string, string>;
  isValid: boolean;
  isDuplicate: boolean;
}

interface UploadHistoryItem {
  id: string;
  entity: string;
  filename: string;
  total: number;
  success: number;
  failed: number;
  date: string;
  status: 'Completed' | 'Partial' | 'Failed';
}

export function BulkUploadFeature() {
  const [activeTab, setActiveTab] = useState<'wizard' | 'history'>('wizard');
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedEntity, setSelectedEntity] = useState<string>(() => {
    if (typeof window === 'undefined') return 'students';
    const entityParam = new URLSearchParams(window.location.search).get('entity')?.trim().toLowerCase();
    return entityParam && Object.prototype.hasOwnProperty.call(BULK_CONFIGS, entityParam) ? entityParam : 'students';
  });
  const [file, setFile] = useState<File | null>(null);
  const [_isParsing, setIsParsing] = useState(false);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [filterErrorsOnly, setFilterErrorsOnly] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [_commitProgress, setCommitProgress] = useState(0);
  const [commitResult, setCommitResult] = useState<{ success: number; failed: number } | null>(null);
  const [history, setHistory] = useState<UploadHistoryItem[]>([]);

  const loadImportHistory = React.useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await httpClient.get<any>('/api/bulk/imports', { signal });
      if (signal?.aborted) return;
      const items = res.data?.data?.items || res.data?.items || [];
      setHistory(
        items.map((item: any) => ({
          id: item.id,
          entity: item.entity,
          filename: item.fileName,
          total: item.totalRows,
          success: item.validRows,
          failed: item.errorRows,
          date: item.createdAt ? new Date(item.createdAt).toLocaleString() : '—',
          status: item.status === 'COMMITTED' ? 'Completed' : item.status === 'CANCELLED' ? 'Failed' : 'Partial',
        }))
      );
    } catch {
      // keep existing
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    httpClient
      .get<any>('/api/bulk/imports', { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const items = res.data?.data?.items || res.data?.items || [];
        setHistory(
          items.map((item: any) => ({
            id: item.id,
            entity: item.entity,
            filename: item.fileName,
            total: item.totalRows,
            success: item.validRows,
            failed: item.errorRows,
            date: item.createdAt ? new Date(item.createdAt).toLocaleString() : '—',
            status: item.status === 'COMMITTED' ? 'Completed' : item.status === 'CANCELLED' ? 'Failed' : 'Partial',
          }))
        );
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const config: EntityUploadConfig = BULK_CONFIGS[selectedEntity] || BULK_CONFIGS.students;

  // ─── File Parsing & Validation ───────────────────────────────────
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      processFile(selectedFile);
    }
  };

  const processFile = (f: File) => {
    setIsParsing(true);
    // Parse CSV / Text using PapaParse
    Papa.parse(f, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        validateUploadedData(results.data as Record<string, any>[]);
        setIsParsing(false);
        setStep(3);
      },
      error: (err) => {
        console.error('File parse error:', err);
        setIsParsing(false);
      },
    });
  };

  const handleUseSampleData = () => {
    validateUploadedData(config.sampleRows);
    setFile(new File([''], `sample_${config.entity}.xlsx`));
    setStep(3);
  };

  const validateUploadedData = (rawRows: Record<string, any>[]) => {
    const validated: ParsedRow[] = rawRows.map((row, idx) => {
      const errors: Record<string, string> = {};
      const normalizedData: Record<string, any> = {};

      // Match field headers (case insensitive / stripped of asterisks)
      config.fields.forEach((f) => {
        const foundKey = Object.keys(row).find(
          (k) => k.toLowerCase().replace(/[*_ ]/g, '') === f.key.toLowerCase().replace(/[*_ ]/g, '') ||
                 k.toLowerCase().includes(f.label.toLowerCase().replace(/[*_ ]/g, ''))
        );
        const val = foundKey ? row[foundKey] : row[f.key];
        normalizedData[f.key] = val !== undefined && val !== null ? String(val).trim() : '';

        // Validation Rules
        if (f.required && !normalizedData[f.key]) {
          errors[f.key] = `${f.label} is required`;
        } else if (normalizedData[f.key]) {
          if (f.type === 'email' && !normalizedData[f.key].includes('@')) {
            errors[f.key] = 'Invalid email address';
          }
          if (f.type === 'phone' && normalizedData[f.key].replace(/[^0-9]/g, '').length < 10) {
            errors[f.key] = 'Mobile must be at least 10 digits';
          }
          if (f.type === 'enum' && f.options && !f.options.some((opt) => opt.toLowerCase() === normalizedData[f.key].toLowerCase())) {
            errors[f.key] = `Must be one of: ${f.options.join(', ')}`;
          }
        }
      });

      const isDuplicate = idx > 0 && rawRows.slice(0, idx).some((prev) => prev.name === row.name || prev.email === row.email);
      if (isDuplicate) {
        errors.duplicate = 'Duplicate record found in file';
      }

      return {
        rowIndex: idx + 1,
        data: normalizedData,
        errors,
        isValid: Object.keys(errors).length === 0,
        isDuplicate,
      };
    });

    setParsedRows(validated);
  };

  // ─── Inline Cell Edit ────────────────────────────────────────────
  const handleCellEdit = (rowIndex: number, fieldKey: string, newValue: string) => {
    setParsedRows((prev) =>
      prev.map((r) => {
        if (r.rowIndex !== rowIndex) return r;
        const updatedData = { ...r.data, [fieldKey]: newValue };
        const errors = { ...r.errors };

        const fieldDef = config.fields.find((f) => f.key === fieldKey);
        if (fieldDef?.required && !newValue.trim()) {
          errors[fieldKey] = `${fieldDef.label} is required`;
        } else {
          delete errors[fieldKey];
        }

        return {
          ...r,
          data: updatedData,
          errors,
          isValid: Object.keys(errors).length === 0,
        };
      })
    );
  };

  // ─── Download Error Report ──────────────────────────────────────
  const handleDownloadErrorReport = async () => {
    const errorRows = parsedRows
      .filter((r) => !r.isValid)
      .map((r) => ({
        Row: r.rowIndex,
        ...r.data,
        ErrorsFound: Object.values(r.errors).join('; '),
      }));

    const columns = [
      { header: 'Row #', key: 'Row', width: 10 },
      ...config.fields.map((f) => ({ header: f.label, key: f.key, width: 20 })),
      { header: 'Errors Found', key: 'ErrorsFound', width: 35 },
    ];

    await exportReport({
      format: 'xlsx',
      title: `${config.title} - Error Report`,
      reportKey: `errors_${config.entity}`,
      columns,
      rows: errorRows,
      school: { name: 'School Administration' },
    });
  };

  // ─── Commit Data ─────────────────────────────────────────────────
  const handleCommit = async () => {
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) return;

    const entityEnum =
      selectedEntity === 'staff'
        ? 'STAFF'
        : selectedEntity === 'fees'
        ? 'FEE_ASSIGNMENTS'
        : selectedEntity === 'marks'
        ? 'MARKS'
        : 'STUDENTS';

    try {
      setIsCommitting(true);
      setCommitProgress(25);

      const uploadRes = await httpClient.post<any>('/api/bulk/imports', {
        entity: entityEnum,
        fileName: file?.name || `${selectedEntity}_import.csv`,
        rows: parsedRows.map((r) => ({
          rowNo: r.rowIndex,
          raw: r.data,
          isValid: r.isValid,
        })),
      });

      const importJob = uploadRes.data?.data || uploadRes.data;
      setCommitProgress(65);

      const commitRes = await httpClient.post<any>(`/api/bulk/imports/${importJob.id}/commit`);
      const commitData = commitRes.data?.data || commitRes.data;
      const rowsCommitted = Number(commitData?.rowsCommitted ?? validRows.length);

      setCommitProgress(100);
      setCommitResult({
        success: rowsCommitted,
        failed: Math.max(0, parsedRows.length - rowsCommitted),
      });

      const { syncAfterMutation } = await import('@/api/crossModuleSync');
      syncAfterMutation('BULK_IMPORT');
      await loadImportHistory();
      toast.success(`Imported ${rowsCommitted} records into database!`);
      setStep(4);
    } catch (e: any) {
      toast.error(e?.message || 'Bulk import failed.');
    } finally {
      setIsCommitting(false);
    }
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;
  const invalidCount = parsedRows.filter((r) => !r.isValid).length;
  const duplicateCount = parsedRows.filter((r) => r.isDuplicate).length;

  const displayRows = filterErrorsOnly ? parsedRows.filter((r) => !r.isValid) : parsedRows;

  return (
    <div className="space-y-6">
      {/* ─── Header & Mode Switcher ─────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-100">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Bulk Upload Engine</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Atomic high-throughput import engine with client-side verification and schema validation
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start">
          <button
            onClick={() => setActiveTab('wizard')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'wizard' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Import Wizard
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'history' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Upload History
          </button>
        </div>
      </div>

      {activeTab === 'wizard' && (
        <div className="space-y-6">
          {/* Stepper Header */}
          <div className="grid grid-cols-4 gap-2 border-b border-slate-200 pb-4">
            {[
              { num: 1, label: '1. Select Entity & Template' },
              { num: 2, label: '2. Upload File' },
              { num: 3, label: '3. Verify & Fix Errors' },
              { num: 4, label: '4. Commit & Done' },
            ].map((s) => (
              <div
                key={s.num}
                className={`text-xs font-semibold flex items-center gap-2 ${
                  step === s.num
                    ? 'text-indigo-600 border-b-2 border-indigo-600 pb-2 -mb-4'
                    : step > s.num
                    ? 'text-emerald-600'
                    : 'text-slate-400'
                }`}
              >
                <span
                  className={`h-5 w-5 rounded-full flex items-center justify-center text-[11px] ${
                    step === s.num
                      ? 'bg-indigo-600 text-white'
                      : step > s.num
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {step > s.num ? '✓' : s.num}
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </div>
            ))}
          </div>

          {/* ═══ STEP 1: Select Entity & Download Template ═══════════ */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {Object.values(BULK_CONFIGS).map((item) => {
                  const Icon = ICON_MAP[item.icon] || Layers;
                  const isSelected = selectedEntity === item.entity;
                  return (
                    <Card
                      key={item.entity}
                      onClick={() => setSelectedEntity(item.entity)}
                      className={`p-5 rounded-2xl border-2 transition-all cursor-pointer relative bg-white ${
                        isSelected ? 'border-indigo-600 shadow-md ring-2 ring-indigo-50' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">{item.description}</p>
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-400">{item.fields.length} Fields</span>
                        <span className={isSelected ? 'text-indigo-600' : 'text-slate-400'}>
                          {isSelected ? 'Selected' : 'Choose'}
                        </span>
                      </div>
                    </Card>
                  );
                })}
              </div>

              {/* Template Download Card */}
              <Card className="p-6 rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/60 to-purple-50/40 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Download Official Excel Template for {config.title}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Includes correct header names, required field markers (*), and verified sample rows
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <Button
                    variant="outline"
                    onClick={() => downloadBulkTemplate(selectedEntity)}
                    className="border-indigo-300 text-indigo-700 hover:bg-indigo-100/50 gap-2 h-9 text-xs font-semibold"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download (.xlsx)</span>
                  </Button>
                  <Button
                    onClick={() => setStep(2)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 h-9 text-xs font-semibold shadow-sm"
                  >
                    <span>Proceed to Upload</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {/* ═══ STEP 2: Drag & Drop Upload ═══════════════════════════ */}
          {step === 2 && (
            <div className="space-y-6">
              <Card className="border-2 border-dashed border-slate-300 rounded-2xl p-10 bg-slate-50/50 hover:bg-slate-50 transition-colors text-center flex flex-col items-center justify-center">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="h-16 w-16 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                  <UploadCloud className="h-8 w-8" />
                </div>

                <h3 className="text-base font-bold text-slate-800">
                  Drag and drop your Excel (.xlsx) or CSV file here
                </h3>
                <p className="text-xs text-slate-500 max-w-md mt-1">
                  Supports up to 5,000 rows or 10 MB. Header row will be automatically mapped to {config.title} attributes.
                </p>

                <div className="flex items-center gap-3 mt-6">
                  <Button
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 text-xs font-semibold"
                  >
                    <UploadCloud className="h-4 w-4" />
                    <span>Browse File</span>
                  </Button>

                  <Button
                    variant="outline"
                    onClick={handleUseSampleData}
                    className="border-slate-200 text-slate-700 hover:bg-slate-100 gap-1.5 text-xs font-semibold"
                  >
                    <Sparkles className="h-4 w-4 text-amber-500" />
                    <span>Load Test Sample Data</span>
                  </Button>
                </div>
              </Card>

              <div className="flex justify-between items-center pt-4">
                <Button variant="ghost" onClick={() => setStep(1)} className="gap-2 text-xs text-slate-600">
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Entity</span>
                </Button>
              </div>
            </div>
          )}

          {/* ═══ STEP 3: Verify, Inline Fix, Error Report ═════════════ */}
          {step === 3 && (
            <div className="space-y-5">
              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <Card className="p-4 rounded-xl border border-slate-200 bg-white">
                  <span className="text-[11px] font-semibold uppercase text-slate-400">Total Rows</span>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{parsedRows.length}</div>
                </Card>
                <Card className="p-4 rounded-xl border border-emerald-100 bg-emerald-50/40">
                  <span className="text-[11px] font-semibold uppercase text-emerald-600">Ready to Commit</span>
                  <div className="text-2xl font-bold text-emerald-700 mt-1">{validCount}</div>
                </Card>
                <Card className="p-4 rounded-xl border border-rose-100 bg-rose-50/40">
                  <span className="text-[11px] font-semibold uppercase text-rose-600">Errors to Fix</span>
                  <div className="text-2xl font-bold text-rose-700 mt-1">{invalidCount}</div>
                </Card>
                <Card className="p-4 rounded-xl border border-amber-100 bg-amber-50/40">
                  <span className="text-[11px] font-semibold uppercase text-amber-600">Duplicate Warnings</span>
                  <div className="text-2xl font-bold text-amber-700 mt-1">{duplicateCount}</div>
                </Card>
              </div>

              {/* Action Strip */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filterErrorsOnly}
                      onChange={(e) => setFilterErrorsOnly(e.target.checked)}
                      className="rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Show rows with errors only ({invalidCount})</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  {invalidCount > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleDownloadErrorReport}
                      className="border-rose-200 text-rose-700 hover:bg-rose-50 gap-1.5 text-xs font-semibold h-8"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Error Report (.xlsx)</span>
                    </Button>
                  )}

                  <Button
                    onClick={handleCommit}
                    disabled={validCount === 0 || isCommitting}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 text-xs font-semibold h-8 shadow-sm disabled:opacity-50"
                  >
                    {isCommitting ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    <span>Commit {validCount} Valid Records</span>
                  </Button>
                </div>
              </div>

              {/* Data Table with Inline Error Highlighting */}
              <Card className="border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-sm">
                <div className="overflow-x-auto max-h-[480px]">
                  <table className="w-full text-left text-xs text-slate-600">
                    <thead className="bg-slate-50 sticky top-0 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 z-10">
                      <tr>
                        <th className="px-3 py-2.5 w-16 text-center">Row</th>
                        <th className="px-3 py-2.5 w-24">Status</th>
                        {config.fields.map((f) => (
                          <th key={f.key} className="px-3 py-2.5">
                            {f.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {displayRows.map((r) => (
                        <tr
                          key={r.rowIndex}
                          className={`transition-colors ${
                            r.isValid ? 'hover:bg-slate-50' : 'bg-rose-50/40 hover:bg-rose-50/70'
                          }`}
                        >
                          <td className="px-3 py-2 text-center font-bold text-slate-400">{r.rowIndex}</td>
                          <td className="px-3 py-2">
                            {r.isValid ? (
                              <Badge className="bg-emerald-50 text-emerald-700 text-[10px] hover:bg-emerald-50">
                                Valid
                              </Badge>
                            ) : (
                              <Badge className="bg-rose-100 text-rose-700 text-[10px] hover:bg-rose-100">
                                Invalid
                              </Badge>
                            )}
                          </td>
                          {config.fields.map((f) => {
                            const err = r.errors[f.key];
                            return (
                              <td key={f.key} className="px-3 py-2 relative">
                                <Input
                                  value={r.data[f.key] || ''}
                                  onChange={(e) => handleCellEdit(r.rowIndex, f.key, e.target.value)}
                                  className={`h-7 text-xs px-2 rounded-md ${
                                    err
                                      ? 'border-rose-400 bg-rose-50/80 text-rose-900 focus:ring-rose-500'
                                      : 'border-transparent bg-transparent hover:border-slate-300 focus:bg-white focus:border-indigo-500'
                                  }`}
                                />
                                {err && (
                                  <span className="block text-[10px] text-rose-600 font-medium mt-0.5">
                                    {err}
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <div className="flex justify-between items-center pt-2">
                <Button variant="ghost" onClick={() => setStep(2)} className="gap-2 text-xs text-slate-600">
                  <ArrowLeft className="h-4 w-4" />
                  <span>Upload Different File</span>
                </Button>
              </div>
            </div>
          )}

          {/* ═══ STEP 4: Success Summary ══════════════════════════════ */}
          {step === 4 && commitResult && (
            <Card className="p-8 rounded-2xl border border-emerald-200 bg-white text-center max-w-xl mx-auto space-y-5">
              <div className="h-16 w-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-10 w-10" />
              </div>

              <div>
                <h2 className="text-xl font-bold text-slate-900">Import Successfully Committed!</h2>
                <p className="text-xs text-slate-500 mt-1">
                  {commitResult.success} {config.title} records have been securely persisted into EduTrio database.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100 text-left">
                <div>
                  <span className="text-[11px] text-slate-400 uppercase font-semibold">Records Created</span>
                  <div className="text-xl font-bold text-emerald-600">{commitResult.success}</div>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 uppercase font-semibold">Skipped / Failed</span>
                  <div className="text-xl font-bold text-slate-600">{commitResult.failed}</div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setStep(1);
                    setParsedRows([]);
                    setFile(null);
                  }}
                  className="text-xs font-semibold h-9"
                >
                  Start Another Upload
                </Button>
                <Button
                  onClick={() => {
                    window.location.href = selectedEntity === 'staff' ? '/admin/teachers' : '/admin/students';
                  }}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold h-9"
                >
                  View Enrolled Records &rarr;
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ─── HISTORY TAB ─────────────────────────────────────────── */}
      {activeTab === 'history' && (
        <Card className="border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-sm">
          <CardHeader className="p-5 pb-3 border-b border-slate-100">
            <CardTitle className="text-sm font-bold text-slate-800">Past Import Audit History</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Batch ID</th>
                  <th className="px-4 py-3">Entity Type</th>
                  <th className="px-4 py-3">File Name</th>
                  <th className="px-4 py-3">Total Rows</th>
                  <th className="px-4 py-3">Success</th>
                  <th className="px-4 py-3">Failed</th>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-indigo-600">{h.id}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{h.entity}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">{h.filename}</td>
                    <td className="px-4 py-3">{h.total}</td>
                    <td className="px-4 py-3 text-emerald-600 font-semibold">{h.success}</td>
                    <td className="px-4 py-3 text-rose-600 font-semibold">{h.failed}</td>
                    <td className="px-4 py-3 text-slate-400">{h.date}</td>
                    <td className="px-4 py-3">
                      <Badge
                        className={
                          h.status === 'Completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : h.status === 'Partial'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-rose-50 text-rose-700'
                        }
                      >
                        {h.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

