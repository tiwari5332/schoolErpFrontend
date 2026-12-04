import React, { useState, useMemo } from 'react';
import {
  FileText,
  Search,
  GraduationCap,
  Users,
  CheckSquare,
  Calendar,
  Wallet,
  CreditCard,
  Award,
  Megaphone,
  Shield,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { REPORT_CATALOG, ReportDefinition } from './reportCatalogData';
import { fetchReportData, ReportGeneratedData } from './reportDataService';
import { ExportMenu } from '@/core/export/ExportMenu';

const MODULE_TABS = ['All', 'Students', 'Attendance', 'Fees', 'Staff', 'Exams', 'Compliance'] as const;

const ICON_MAP: Record<string, React.ElementType> = {
  GraduationCap,
  Users,
  CheckSquare,
  Calendar,
  Wallet,
  CreditCard,
  Award,
  Megaphone,
  Shield,
};

export function ReportsFeature() {
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [selectedModule, setSelectedModule] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Filter catalog
  const filteredCatalog = useMemo(() => {
    return REPORT_CATALOG.filter((rep) => {
      const matchModule = selectedModule === 'All' || rep.module === selectedModule;
      const matchSearch =
        !searchQuery ||
        rep.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rep.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchModule && matchSearch;
    });
  }, [selectedModule, searchQuery]);

  const activeReport = useMemo(() => {
    return REPORT_CATALOG.find((r) => r.id === selectedReportId) || null;
  }, [selectedReportId]);

  const [reportState, setReportState] = useState<{ key: string; data: ReportGeneratedData | null }>({
    key: '',
    data: null,
  });

  const reportRequestKey = activeReport ? `${activeReport.id}:${JSON.stringify(filters)}` : '';
  const reportData = activeReport && reportState.key === reportRequestKey ? reportState.data : null;
  const isLoadingReport = Boolean(activeReport && reportState.key !== reportRequestKey);

  React.useEffect(() => {
    if (!activeReport || !reportRequestKey) return;
    let cancelled = false;
    fetchReportData(activeReport.id, filters)
      .then((data) => {
        if (!cancelled) setReportState({ key: reportRequestKey, data });
      })
      .catch(() => {
        if (!cancelled) setReportState({ key: reportRequestKey, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [activeReport, filters, reportRequestKey]);

  // Pagination slice
  const paginatedRows = useMemo(() => {
    if (!reportData) return [];
    const start = (page - 1) * pageSize;
    return reportData.rows.slice(start, start + pageSize);
  }, [reportData, page, pageSize]);

  const totalPages = reportData ? Math.max(1, Math.ceil(reportData.rows.length / pageSize)) : 1;

  const handleSelectReport = (report: ReportDefinition) => {
    setSelectedReportId(report.id);
    setFilters(report.defaultFilters);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* ─── Breadcrumb & Top Bar ───────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-100">
        <div>
          {activeReport ? (
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedReportId(null)}
                className="h-9 px-3 gap-1.5 text-slate-600 hover:text-indigo-600 border-slate-200"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>All Reports</span>
              </Button>
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <span>{activeReport.title}</span>
                  <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 text-xs">
                    {activeReport.module}
                  </Badge>
                </h1>
                <p className="text-xs text-slate-500">{activeReport.description}</p>
              </div>
            </div>
          ) : (
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Reports & Compliance Center</h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Generate, preview, and download statutory, academic, and financial reports
              </p>
            </div>
          )}
        </div>

        {activeReport && reportData && (
          <div className="flex items-center gap-3 self-end sm:self-auto">
            <ExportMenu
              buttonLabel="Download Report"
              getExportOptions={() => ({
                title: activeReport.title,
                reportKey: activeReport.key,
                filtersApplied: filters,
                columns: reportData.columns,
                rows: reportData.rows,
                totals: reportData.totals,
                school: {
                  name: 'School Administration',
                  slug: 'school-report',
                },
                generatedBy: 'School Administrator',
              })}
            />
          </div>
        )}
      </div>

      {/* ─── CATALOG VIEW ────────────────────────────────────────── */}
      {!activeReport && (
        <div className="space-y-5">
          {/* Module Filter Pills & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-1.5 bg-slate-100/80 p-1.5 rounded-xl border border-slate-200/60 max-w-2xl">
              {MODULE_TABS.map((tab) => (
                <button
                  key={tab}
                  onClick={() => setSelectedModule(tab)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all ${
                    selectedModule === tab
                      ? 'bg-white text-indigo-600 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search report name or keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs rounded-xl border-slate-200 bg-white"
              />
            </div>
          </div>

          {/* Report Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCatalog.map((rep) => {
              const Icon = ICON_MAP[rep.icon] || FileText;
              return (
                <Card
                  key={rep.id}
                  onClick={() => handleSelectReport(rep)}
                  className="group relative border border-slate-200/80 rounded-2xl p-5 hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer bg-white flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        {rep.badge && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            {rep.badge}
                          </span>
                        )}
                        <span className="text-xs text-slate-400 font-medium">{rep.module}</span>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-slate-800 group-hover:text-indigo-600 transition-colors">
                        {rep.title}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                        {rep.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400 group-hover:text-indigo-600 font-medium">
                    <span>{rep.columns.length} columns defined</span>
                    <span className="flex items-center gap-1">
                      Preview & Export &rarr;
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── REPORT PREVIEW & FILTER VIEW ───────────────────────── */}
      {isLoadingReport && (
        <div className="p-8 text-center text-xs text-slate-500">Generating live database report...</div>
      )}
      {!isLoadingReport && activeReport && reportData && (
        <div className="space-y-5">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-4 rounded-xl border border-slate-200/80 bg-white">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Entries</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{reportData.stats.totalRecords} Records</div>
            </Card>
            <Card className="p-4 rounded-xl border border-slate-200/80 bg-white">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {reportData.stats.primaryMetricLabel}
              </span>
              <div className="text-2xl font-bold text-indigo-600 mt-1">{reportData.stats.primaryMetricValue}</div>
            </Card>
            <Card className="p-4 rounded-xl border border-slate-200/80 bg-white">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {reportData.stats.secondaryMetricLabel}
              </span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{reportData.stats.secondaryMetricValue}</div>
            </Card>
          </div>

          {/* Interactive Preview Table Card */}
          <Card className="border border-slate-200/80 rounded-2xl shadow-sm bg-white overflow-hidden">
            <CardHeader className="px-5 py-4 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-slate-800">
                  Data Preview ({reportData.rows.length} rows total)
                </CardTitle>
                <p className="text-xs text-slate-400 mt-0.5">
                  Live verified data from current academic session
                </p>
              </div>

              <div className="text-xs text-slate-500 font-medium">
                Page {page} of {totalPages}
              </div>
            </CardHeader>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    {reportData.columns.map((col) => (
                      <th
                        key={col.key}
                        className={`px-4 py-3 ${
                          col.align === 'center'
                            ? 'text-center'
                            : col.align === 'right' || col.type === 'number' || col.type === 'currency'
                            ? 'text-right'
                            : 'text-left'
                        }`}
                      >
                        {col.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-indigo-50/30 transition-colors">
                      {reportData.columns.map((col) => {
                        const val = row[col.key];
                        return (
                          <td
                            key={col.key}
                            className={`px-4 py-2.5 whitespace-nowrap font-medium text-slate-700 ${
                              col.align === 'center'
                                ? 'text-center'
                                : col.align === 'right' || col.type === 'number' || col.type === 'currency'
                                ? 'text-right'
                                : 'text-left'
                            }`}
                          >
                            {col.type === 'currency' && typeof val === 'number'
                              ? `₹${val.toLocaleString('en-IN')}`
                              : val !== undefined && val !== null
                              ? String(val)
                              : '—'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>

                {/* Totals Row */}
                {reportData.totals && (
                  <tfoot className="bg-slate-50/90 font-bold text-slate-900 border-t-2 border-slate-300">
                    <tr>
                      {reportData.columns.map((col, idx) => {
                        const val = reportData.totals?.[col.key];
                        return (
                          <td
                            key={col.key}
                            className={`px-4 py-3 ${
                              col.align === 'center'
                                ? 'text-center'
                                : col.align === 'right' || col.type === 'number' || col.type === 'currency'
                                ? 'text-right'
                                : 'text-left'
                            }`}
                          >
                            {col.type === 'currency' && typeof val === 'number'
                              ? `₹${val.toLocaleString('en-IN')}`
                              : val !== undefined
                              ? String(val)
                              : idx === 0
                              ? 'Total'
                              : ''}
                          </td>
                        );
                      })}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing {(page - 1) * pageSize + 1} to{' '}
                {Math.min(page * pageSize, reportData.rows.length)} of {reportData.rows.length} records
              </span>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="h-8 px-2.5 border-slate-200"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 font-semibold text-slate-700">
                  {page} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  className="h-8 px-2.5 border-slate-200"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

