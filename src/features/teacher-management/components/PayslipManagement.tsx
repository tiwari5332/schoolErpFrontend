import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, FileText, Download, PlayCircle, Eye, Building2, CheckCircle2, Loader2, CalendarClock, AlertTriangle, Zap, BarChart3 } from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious
} from "@/components/ui/pagination";
import { Teacher } from '../constants';
import teacherService, { getStaffCompensation, PayrollConfigDTO, PayrollRunDTO } from '@/api/services/teacherService';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toast } from '@/components/ui/Toast';
import { usePermission } from '@/shared/hooks/usePermission';
import { ROUTES } from '@/shared/constants/routes';
import { useAppStore, useSchoolStore } from '@/store';

interface SkippedStaffDiagnostic {
  staffId: string;
  staffName: string;
  reason: string;
  month?: string;
}

interface PayslipManagementProps {
  teachers: Teacher[];
}

export function PayslipManagement({ teachers }: PayslipManagementProps) {
  const navigate = useNavigate();
  const { can, canAny } = usePermission();
  const canViewPayroll = canAny(['payroll.view', 'payroll.generate', 'payroll.pay']);
  const canGenerate = can('payroll.generate');
  const canMarkPaid = can('payroll.pay');
  const canViewSchedule = canAny(['payroll.view', 'hr.settings.manage']);
  const canManageSettings = can('settings.manage');
  const canViewReports = can('reports.view');
  const authSchoolName = useAppStore((s) => s.user?.schoolName);
  const cachedSchoolName = useSchoolStore((s) => s.profile?.name);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'GENERATED' | 'PAID'>('ALL');
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [payslips, setPayslips] = useState<PayrollRunDTO[]>([]);
  const [calendarMeta, setCalendarMeta] = useState<{ totalWorkingDays: number; holidayDays: number; weeklyOffDays: number } | null>(null);
  const [scheduleInfo, setScheduleInfo] = useState<{
    payrollConfig: PayrollConfigDTO;
    nextRunDate: string;
    nextTargetMonth: string;
    lastAutoRun: { month: string; triggerDate: string; generatedCount: number; ranAt: string } | null;
  } | null>(null);
  const [loadedSchoolName, setLoadedSchoolName] = useState<string | null>(null);
  const schoolName = loadedSchoolName || cachedSchoolName || authSchoolName || 'School Administration';

  const [loadedKey, setLoadedKey] = useState('');
  const [manualLoading, setManualLoading] = useState(false);
  const currentKey = selectedMonth;
  const loading = canViewPayroll && (manualLoading || loadedKey !== currentKey);
  const [running, setRunning] = useState(false);
  const [runningDue, setRunningDue] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [selectedPayslip, setSelectedPayslip] = useState<{ teacher: Teacher; payslip: PayrollRunDTO } | null>(null);
  const [isViewingPayslip, setIsViewingPayslip] = useState(false);

  // Run Payroll options & skipped staff diagnostics
  const [isRunModalOpen, setIsRunModalOpen] = useState(false);
  const [runStaffId, setRunStaffId] = useState<string>('ALL');
  const [includeUnconfigured, setIncludeUnconfigured] = useState(false);
  const [runNotes, setRunNotes] = useState('');
  const [skippedStaffList, setSkippedStaffList] = useState<SkippedStaffDiagnostic[]>([]);
  const [isSkippedOpen, setIsSkippedOpen] = useState(false);

  const fetchPayslips = useCallback(async (month: string) => {
    if (!canViewPayroll) return;
    setManualLoading(true);
    try {
      const list = await teacherService.getPayrollRuns({ month, pageSize: 200 });
      setPayslips(Array.isArray(list) ? list : []);
    } catch {
      setPayslips([]);
    } finally {
      setLoadedKey(month);
      setManualLoading(false);
    }
  }, [canViewPayroll]);

  useEffect(() => {
    if (!canViewPayroll) return;
    let cancelled = false;
    teacherService
      .getPayrollRuns({ month: selectedMonth, pageSize: 200 })
      .then((list) => {
        if (!cancelled) setPayslips(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setPayslips([]);
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(selectedMonth);
      });
    return () => {
      cancelled = true;
    };
  }, [canViewPayroll, selectedMonth]);

  useEffect(() => {
    let cancelled = false;
    if (canManageSettings) {
      useSchoolStore
        .getState()
        .fetchSchoolProfileOnce()
        .then((s) => {
          if (!cancelled && s?.name) setLoadedSchoolName(s.name);
        })
        .catch(() => {});
    }

    if (canViewSchedule) {
      teacherService
        .getPayrollSchedule()
        .then((sched) => {
          if (!cancelled) {
            setScheduleInfo(sched);
            if (typeof sched?.payrollConfig?.includeUnconfiguredDefault === 'boolean') {
              setIncludeUnconfigured(sched.payrollConfig.includeUnconfiguredDefault);
            }
          }
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [canManageSettings, canViewSchedule]);

  const payslipByStaffId = useMemo(() => {
    const map = new Map<string, PayrollRunDTO>();
    for (const p of payslips) {
      if (p.month === selectedMonth) {
        map.set(p.staffId, p);
      }
    }
    return map;
  }, [payslips, selectedMonth]);

  const summaryStats = useMemo(() => {
    let paidCount = 0;
    let generatedCount = 0;
    let totalNet = 0;
    for (const p of payslipByStaffId.values()) {
      if (p.status === 'PAID') paidCount += 1;
      else generatedCount += 1;
      totalNet += Number(p.netSalary || 0);
    }
    return { totalRuns: payslipByStaffId.size, paidCount, generatedCount, totalNet };
  }, [payslipByStaffId]);

  const activeTeachers = useMemo(
    () => teachers.filter((t) => String(t.status || 'Active').toLowerCase() === 'active'),
    [teachers],
  );

  const filteredTeachers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return teachers.filter((teacher) => {
      const run = payslipByStaffId.get(teacher.id);
      const isActive = String(teacher.status || 'Active').toLowerCase() === 'active';
      // Hide inactive/resigned staff unless they already have a payroll run for the selected month
      if (!isActive && !run) return false;
      if (query) {
        const matchesQuery =
          teacher.name.toLowerCase().includes(query) ||
          teacher.id.toLowerCase().includes(query) ||
          String((teacher as any).employeeCode || '').toLowerCase().includes(query);
        if (!matchesQuery) return false;
      }
      if (statusFilter !== 'ALL') {
        return Boolean(run && run.status === statusFilter);
      }
      return true;
    });
  }, [teachers, searchTerm, statusFilter, payslipByStaffId]);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 7;

  const totalPages = Math.max(1, Math.ceil(filteredTeachers.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredTeachers.length);
  const paginatedTeachers = useMemo(
    () => filteredTeachers.slice(startIndex, endIndex),
    [filteredTeachers, startIndex, endIndex],
  );

  const formatCurrency = useCallback((amount: number) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
  }, []);

  const handleOpenRunModal = () => {
    setRunStaffId('ALL');
    setRunNotes('');
    setIsRunModalOpen(true);
  };

  const handleGeneratePayroll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setRunning(true);
      const result = await teacherService.generatePayrollRun({
        month: selectedMonth,
        ...(runStaffId !== 'ALL' ? { staffId: runStaffId } : {}),
        includeUnconfigured,
        ...(runNotes.trim() ? { notes: runNotes.trim() } : {}),
      });
      if (result.calendar) setCalendarMeta(result.calendar);

      const skipped = Array.isArray(result.skippedStaff) ? result.skippedStaff : [];
      setSkippedStaffList(skipped.map((s) => ({ ...s, month: selectedMonth })));

      await fetchPayslips(selectedMonth);
      setIsRunModalOpen(false);

      const skippedCount = Number(result.skippedUnconfiguredCount ?? skipped.length ?? 0);
      if (skippedCount > 0) {
        toast.success(
          `Processed ${result.generatedCount} payslip(s) for ${selectedMonth}. Skipped ${skippedCount} staff — inspect skipped diagnostics for details.`,
        );
      } else {
        toast.success(`Processed ${result.generatedCount} dynamic payslip(s) for ${selectedMonth}.`);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to generate payroll.');
    } finally {
      setRunning(false);
    }
  };

  const handleRunDuePayrolls = async () => {
    try {
      setRunningDue(true);
      const res = await teacherService.runDuePayrolls();
      const results = Array.isArray(res?.results) ? res.results : [];
      const totalGenerated = results.reduce((sum, r) => sum + Number(r?.generatedCount || 0), 0);
      const aggregatedSkipped: SkippedStaffDiagnostic[] = [];
      for (const item of results) {
        if (Array.isArray(item?.skippedStaff)) {
          for (const s of item.skippedStaff) {
            aggregatedSkipped.push({
              staffId: String(s.staffId || ''),
              staffName: String(s.staffName || 'Staff Member'),
              reason: String(s.reason || 'Skipped during scheduled payroll run'),
              month: item.month ? String(item.month) : undefined,
            });
          }
        }
      }
      if (aggregatedSkipped.length > 0) {
        setSkippedStaffList(aggregatedSkipped);
      }

      await fetchPayslips(selectedMonth);
      if (canViewSchedule) {
        teacherService.getPayrollSchedule().then(setScheduleInfo).catch(() => {});
      }

      if (results.length === 0) {
        toast.info('No due auto-payroll cycles pending at this time.');
      } else {
        toast.success(
          `Due auto-payroll finished: generated ${totalGenerated} payslip(s) across ${results.length} due schedule(s).`,
        );
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to execute due auto-payroll.');
    } finally {
      setRunningDue(false);
    }
  };

  const handleMarkPaid = async (payrollId: string) => {
    try {
      setPayingId(payrollId);
      const updated = await teacherService.markPayrollPaid(payrollId);
      setPayslips((prev) => prev.map((p) => (p.id === payrollId ? updated : p)));
      if (selectedPayslip?.payslip?.id === payrollId) {
        setSelectedPayslip({ teacher: selectedPayslip.teacher, payslip: updated });
      }
      toast.success('Payslip marked as PAID.');
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to mark payslip as paid.');
    } finally {
      setPayingId(null);
    }
  };

  const handleDownloadPayslipPdf = () => {
    if (!selectedPayslip) return;
    const { teacher, payslip } = selectedPayslip;
    const bd = payslip.breakdown;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(schoolName, 14, 18);
    doc.setFontSize(13);
    doc.text('Salary Payslip', 14, 26);
    doc.setFontSize(10);
    doc.text(`Payslip ID: ${payslip.id}`, 14, 34);
    doc.text(`Month: ${payslip.month}  |  Status: ${payslip.status}`, 120, 34);
    doc.text(`Employee: ${teacher.name} (${(teacher as any).employeeCode || teacher.id})`, 14, 41);
    const deptName = typeof teacher.department === 'object' && teacher.department ? (teacher.department as any).name : String(teacher.department || 'General');
    doc.text(`Department: ${deptName} | Designation: ${(teacher as any).designation || (teacher as any).subject || teacher.subjects?.[0] || 'Faculty'}`, 14, 48);
    doc.text(
      `Working Days: ${payslip.workingDays} | Paid Days: ${payslip.presentDays} | Paid Leave: ${bd?.paidLeaveDays ?? 0} | Unpaid Leave: ${bd?.unpaidLeaveDays ?? 0} | Total LOP: ${payslip.lopDays}`,
      14,
      55,
    );
    doc.text(
      `Late Marks: ${bd?.lateMarks ?? 0} | Late Penalty Days: ${bd?.latePenaltyDays ?? 0} | Quota-Excess LOP: ${bd?.quotaExcessLopDays ?? 0} | Holiday/WeekOff: ${bd?.holidayDays ?? 0}/${bd?.weeklyOffDays ?? 0}`,
      14,
      61,
    );

    const fixedDed = bd?.fixedDeductions ?? payslip.deductions;
    const lopDed = bd?.lopDeduction ?? 0;
    const earningsRows =
      Array.isArray(bd?.earnings) && bd.earnings.length > 0
        ? bd.earnings.map((item) => [item.label, 'Earnings', Number(item.amount || 0).toLocaleString('en-IN')])
        : [
            ['Basic Pay (Pro-Rated Eligible)', 'Earnings', payslip.basicSalary.toLocaleString('en-IN')],
            ['Allowances', 'Earnings', payslip.allowances.toLocaleString('en-IN')],
          ];
    const deductionRows =
      Array.isArray(bd?.deductions) && bd.deductions.length > 0
        ? bd.deductions.map((item) => [item.label, 'Deductions', `-${Number(item.amount || 0).toLocaleString('en-IN')}`])
        : [
            ['Statutory Deductions', 'Deductions', `-${fixedDed.toLocaleString('en-IN')}`],
            ...(lopDed > 0
              ? [['Loss of Pay (Unpaid / Quota / Late / Absent)', 'Deductions', `-${lopDed.toLocaleString('en-IN')}`]]
              : []),
          ];

    autoTable(doc, {
      startY: 68,
      head: [['Component', 'Category', 'Amount (INR)']],
      body: [
        ...earningsRows,
        ['Gross Earned Salary', 'Earnings Total', payslip.grossSalary.toLocaleString('en-IN')],
        ...deductionRows,
        ['Total Deductions', 'Deductions Total', `-${payslip.deductions.toLocaleString('en-IN')}`],
        ['Net Payable Salary', 'Net Total', payslip.netSalary.toLocaleString('en-IN')],
      ],
    });
    doc.save(`Payslip_${(teacher as any).employeeCode || teacher.id}_${payslip.month}.pdf`);
    toast.success('Payslip PDF downloaded.');
  };

  const handleViewPayslip = (teacher: Teacher, payslip: PayrollRunDTO) => {
    setSelectedPayslip({ teacher, payslip });
    setIsViewingPayslip(true);
  };

  return (
    <Card className="border-0 shadow-xl hover-lift glass-card">
      <CardHeader className="pb-4 border-b border-slate-100">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-indigo-100 rounded-lg flex items-center justify-center">
              <FileText className="h-5 w-5 text-indigo-600" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-slate-800">
                Payroll &amp; Payslips
              </CardTitle>
              <CardDescription className="text-sm text-slate-500">
                Generate, audit, and disburse monthly employee payslips
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search employee..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-10 h-10 w-full sm:w-[190px] border-2 border-slate-200 focus:border-indigo-300 focus:ring-indigo-100 transition-all duration-200"
              />
            </div>
            <Input
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setCurrentPage(1);
              }}
              className="h-10 w-full sm:w-[150px] border-2 border-slate-200 focus:border-indigo-300"
            />
            <Select
              value={statusFilter}
              onValueChange={(val: 'ALL' | 'GENERATED' | 'PAID') => {
                setStatusFilter(val);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[140px] border-2 border-slate-200 text-xs font-medium">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="GENERATED">Generated (Due)</SelectItem>
                <SelectItem value="PAID">Paid Only</SelectItem>
              </SelectContent>
            </Select>
            {canGenerate && (
              <>
                <Button
                  onClick={handleOpenRunModal}
                  disabled={running || runningDue}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 shadow-md shadow-indigo-200 h-10"
                >
                  {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}
                  {running ? 'Processing...' : 'Run Payroll'}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleRunDuePayrolls}
                  disabled={running || runningDue}
                  className="border-indigo-200 text-indigo-700 hover:bg-indigo-50 gap-1.5 h-10"
                >
                  {runningDue ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                  Run Due Auto-Payroll
                </Button>
              </>
            )}
            {canViewReports && (
              <Button
                variant="outline"
                onClick={() => navigate(ROUTES.REPORTS)}
                className="border-slate-200 text-slate-700 hover:bg-slate-50 gap-1.5 h-10"
                title="Open Institutional Staff & Attendance Reports"
              >
                <BarChart3 className="h-4 w-4" />
                HR Reports
              </Button>
            )}
          </div>
        </div>

        {/* School Auto-Payroll Schedule, Totals & Diagnostics Strip */}
        {(scheduleInfo || calendarMeta || summaryStats.totalRuns > 0 || skippedStaffList.length > 0) && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-indigo-900">
              <CalendarClock className="h-4 w-4 text-indigo-600 shrink-0" />
              {scheduleInfo ? (
                <span>
                  Auto-Payroll:{' '}
                  <strong>
                    {scheduleInfo.payrollConfig.autoGenerateEnabled
                      ? scheduleInfo.payrollConfig.scheduleMode === 'MONTH_END'
                        ? 'Active (End of Every Month)'
                        : `Active (Monthly on Day ${scheduleInfo.payrollConfig.generationDay})`
                      : 'Disabled (Manual Only)'}
                  </strong>
                  {scheduleInfo.payrollConfig.autoGenerateEnabled && (
                    <span className="ml-2 text-indigo-700">
                      • Next Run: <strong>{scheduleInfo.nextRunDate}</strong> (Cycle {scheduleInfo.nextTargetMonth})
                    </span>
                  )}
                </span>
              ) : (
                <span>Dynamic Working-Day &amp; LOP Payroll Calculation</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-indigo-800">
              {summaryStats.totalRuns > 0 && (
                <>
                  <Badge variant="outline" className="bg-white border-indigo-200 text-indigo-700">
                    {summaryStats.paidCount} Paid / {summaryStats.generatedCount} Generated
                  </Badge>
                  <Badge variant="outline" className="bg-white border-emerald-200 text-emerald-700">
                    Net Cycle Total: {formatCurrency(summaryStats.totalNet)}
                  </Badge>
                </>
              )}
              {calendarMeta && (
                <>
                  <Badge variant="outline" className="bg-white border-indigo-200">
                    {calendarMeta.totalWorkingDays} Working Days
                  </Badge>
                  <Badge variant="outline" className="bg-white border-indigo-200">
                    {calendarMeta.holidayDays} Holidays Excluded
                  </Badge>
                </>
              )}
              {skippedStaffList.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsSkippedOpen(true)}
                  className="h-6 px-2 text-[11px] border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 gap-1"
                >
                  <AlertTriangle className="h-3 w-3" />
                  Skipped Staff ({skippedStaffList.length})
                </Button>
              )}
            </div>
          </div>
        )}
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow className="border-slate-100">
                <TableHead className="font-medium text-slate-600 pl-6">Employee Info</TableHead>
                <TableHead className="font-medium text-slate-600 text-center">Paid / Work Days</TableHead>
                <TableHead className="font-medium text-slate-600 text-center">Status</TableHead>
                <TableHead className="font-medium text-slate-600 text-right">Earned Gross</TableHead>
                <TableHead className="font-medium text-slate-600 text-right">Deductions + LOP</TableHead>
                <TableHead className="font-medium text-slate-600 text-right">Net Payable</TableHead>
                <TableHead className="font-medium text-slate-600 text-right pr-6">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedTeachers.map((teacher) => {
                const payslip = payslipByStaffId.get(teacher.id);
                const comp = getStaffCompensation(teacher);

                return (
                  <TableRow key={teacher.id} className="border-slate-100 hover:bg-slate-50/50 transition-colors">
                    <TableCell className="pl-6">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 ring-1 ring-slate-200">
                          <AvatarImage src={teacher.avatar} />
                          <AvatarFallback className="bg-indigo-50 text-indigo-700 font-medium text-xs">
                            {(teacher.name || 'Staff')
                              .split(' ')
                              .filter(Boolean)
                              .map(n => n[0])
                              .join('')
                              .toUpperCase()
                              .slice(0, 2) || 'T'}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium text-slate-900">{teacher.name}</div>
                          <div className="text-xs text-slate-500">{(teacher as any).employeeCode || teacher.id}</div>
                        </div>
                      </div>
                    </TableCell>

                    {payslip ? (
                      <>
                        <TableCell className="text-center text-xs">
                          <div className="font-semibold text-slate-800">
                            {payslip.presentDays} / {payslip.workingDays} d
                          </div>
                          {payslip.lopDays > 0 && (
                            <div className="text-[10px] font-medium text-rose-600">
                              {payslip.lopDays}d LOP
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge
                            className={
                              payslip.status === 'PAID'
                                ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                                : 'bg-indigo-100 text-indigo-700 border-indigo-200'
                            }
                          >
                            {payslip.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right text-slate-600 font-medium">
                          {formatCurrency(payslip.grossSalary)}
                        </TableCell>
                        <TableCell className="text-right text-rose-600">
                          - {formatCurrency(payslip.deductions)}
                        </TableCell>
                        <TableCell className="text-right font-bold text-slate-900">
                          {formatCurrency(payslip.netSalary)}
                        </TableCell>
                        <TableCell className="text-right pr-6 space-x-2">
                          {canMarkPaid && payslip.status !== 'PAID' && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={payingId === payslip.id}
                              onClick={() => handleMarkPaid(payslip.id)}
                              className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            >
                              {payingId === payslip.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                              )}
                              Mark Paid
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewPayslip(teacher, payslip)}
                            className="border-indigo-200 text-indigo-600 hover:bg-indigo-50"
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View
                          </Button>
                        </TableCell>
                      </>
                    ) : loading ? (
                      <>
                        <TableCell colSpan={6} className="text-center text-xs text-slate-400">Loading payroll status...</TableCell>
                      </>
                    ) : (
                      <>
                        <TableCell className="text-center text-xs text-slate-400">—</TableCell>
                        <TableCell className="text-center">
                          {!comp.isConfigured ? (
                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px]">
                              No Salary Structure
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-slate-400 border-slate-200">
                              Pending
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-slate-400">-</TableCell>
                        <TableCell className="text-right text-slate-400">-</TableCell>
                        <TableCell className="text-right text-slate-400">-</TableCell>
                        <TableCell className="text-right pr-6">
                          <span className="text-xs text-slate-400">
                            {!comp.isConfigured ? 'Assign salary first' : 'Run payroll first'}
                          </span>
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {filteredTeachers.length === 0 && (
            <div className="p-8 text-center text-slate-400">
              No employees found matching your search.
            </div>
          )}
        </div>

        {/* Pagination */}
        {filteredTeachers.length > 0 && (
          <div className="py-4 border-t border-slate-100 flex items-center justify-between px-6">
            <div className="text-sm text-slate-500">
              Showing {startIndex + 1} to {endIndex} of {filteredTeachers.length} entries
            </div>
            <Pagination className="w-auto mx-0">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className={safePage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
                {Array.from({ length: totalPages }).map((_, idx) => (
                  <PaginationItem key={idx}>
                    <PaginationLink
                      onClick={() => setCurrentPage(idx + 1)}
                      isActive={safePage === idx + 1}
                      className="cursor-pointer"
                    >
                      {idx + 1}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className={safePage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </CardContent>

      {/* Payslip View Modal */}
      <Dialog open={isViewingPayslip} onOpenChange={setIsViewingPayslip}>
        <DialogContent className="max-w-2xl">
          <DialogHeader className="border-b pb-4 mb-4">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                  <Building2 className="h-6 w-6" />
                </div>
                <div>
                  <DialogTitle className="text-2xl font-bold text-slate-900">{schoolName}</DialogTitle>
                  <DialogDescription>
                    Salary Slip for {selectedMonth} • Working Days: {selectedPayslip?.payslip.workingDays ?? 26}, Present: {selectedPayslip?.payslip.presentDays ?? 26}, LOP: {selectedPayslip?.payslip.lopDays ?? 0}
                  </DialogDescription>
                </div>
              </div>
              <Button variant="outline" size="sm" className="gap-2" onClick={handleDownloadPayslipPdf}>
                <Download className="h-4 w-4" /> Download PDF
              </Button>
            </div>
          </DialogHeader>

          {selectedPayslip && (
            <div className="space-y-6">
              {/* Employee Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div>
                  <div className="text-xs text-slate-500 uppercase">Employee ID</div>
                  <div className="font-semibold text-slate-900">{selectedPayslip.teacher.id}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 uppercase">Employee Name</div>
                  <div className="font-semibold text-slate-900">{selectedPayslip.teacher.name}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 uppercase">Designation</div>
                  <div className="font-semibold text-slate-900">{(selectedPayslip.teacher as any).designation || (selectedPayslip.teacher as any).subject || selectedPayslip.teacher.subjects?.[0] || 'Faculty'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 uppercase">Department</div>
                  <div className="font-semibold text-slate-900">
                    {typeof selectedPayslip.teacher.department === 'object' && selectedPayslip.teacher.department
                      ? (selectedPayslip.teacher.department as any).name
                      : String(selectedPayslip.teacher.department || 'General')}
                  </div>
                </div>
              </div>

              {/* Earnings & Deductions Split */}
              <div className="grid md:grid-cols-2 gap-6">
                {/* Earnings */}
                <div>
                  <h4 className="font-bold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-t-lg border border-emerald-100 border-b-0">Earnings</h4>
                  <div className="border border-slate-200 rounded-b-lg overflow-hidden">
                    {Array.isArray(selectedPayslip.payslip.breakdown?.earnings) &&
                    selectedPayslip.payslip.breakdown.earnings.length > 0 ? (
                      selectedPayslip.payslip.breakdown.earnings.map((item, idx) => (
                        <div key={`${item.label}-${idx}`} className="flex justify-between p-3 border-b text-sm">
                          <span className="text-slate-600">{item.label}</span>
                          <span className="font-medium text-slate-900">{formatCurrency(Number(item.amount || 0))}</span>
                        </div>
                      ))
                    ) : (
                      <>
                        <div className="flex justify-between p-3 border-b text-sm">
                          <span className="text-slate-600">Basic Pay</span>
                          <span className="font-medium text-slate-900">{formatCurrency(selectedPayslip.payslip.basicSalary)}</span>
                        </div>
                        <div className="flex justify-between p-3 border-b text-sm">
                          <span className="text-slate-600">Allowances</span>
                          <span className="font-medium text-slate-900">{formatCurrency(selectedPayslip.payslip.allowances)}</span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between p-3 bg-slate-50 text-sm font-bold">
                      <span className="text-slate-900">Total Earnings</span>
                      <span className="text-emerald-600">{formatCurrency(selectedPayslip.payslip.grossSalary)}</span>
                    </div>
                  </div>
                </div>

                {/* Deductions */}
                <div>
                  <h4 className="font-bold text-rose-700 bg-rose-50 px-3 py-2 rounded-t-lg border border-rose-100 border-b-0">Deductions</h4>
                  <div className="border border-slate-200 rounded-b-lg overflow-hidden h-full flex flex-col">
                    {Array.isArray(selectedPayslip.payslip.breakdown?.deductions) &&
                    selectedPayslip.payslip.breakdown.deductions.length > 0 ? (
                      selectedPayslip.payslip.breakdown.deductions.map((item, idx) => (
                        <div key={`${item.label}-${idx}`} className="flex justify-between p-3 border-b text-sm">
                          <span className="text-slate-600">{item.label}</span>
                          <span className="font-medium text-slate-900">{formatCurrency(Number(item.amount || 0))}</span>
                        </div>
                      ))
                    ) : (
                      <>
                        <div className="flex justify-between p-3 border-b text-sm">
                          <span className="text-slate-600">Statutory Deductions</span>
                          <span className="font-medium text-slate-900">
                            {formatCurrency(selectedPayslip.payslip.breakdown?.fixedDeductions ?? selectedPayslip.payslip.deductions)}
                          </span>
                        </div>
                        {(selectedPayslip.payslip.breakdown?.lopDeduction ?? 0) > 0 && (
                          <div className="flex justify-between p-3 border-b text-sm bg-rose-50/40">
                            <span className="text-rose-700">
                              Loss of Pay ({selectedPayslip.payslip.lopDays}d unpaid/absent/half-day)
                            </span>
                            <span className="font-medium text-rose-700">
                              {formatCurrency(selectedPayslip.payslip.breakdown?.lopDeduction ?? 0)}
                            </span>
                          </div>
                        )}
                      </>
                    )}
                    <div className="flex-grow"></div>
                    <div className="flex justify-between p-3 bg-slate-50 text-sm font-bold border-t">
                      <span className="text-slate-900">Total Deductions</span>
                      <span className="text-rose-600">{formatCurrency(selectedPayslip.payslip.deductions)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Itemized Attendance, Leave & LOP Breakdown */}
              {selectedPayslip.payslip.breakdown && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Itemized Attendance, Leave &amp; LOP Breakdown
                    </h4>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {selectedPayslip.payslip.breakdown.leaveTemplateName && (
                        <Badge variant="outline" className="bg-white border-slate-200 text-slate-700">
                          Policy: {selectedPayslip.payslip.breakdown.leaveTemplateName}
                        </Badge>
                      )}
                      {selectedPayslip.payslip.breakdown.joiningDateProrated && (
                        <Badge variant="outline" className="bg-amber-50 border-amber-200 text-amber-800">
                          Joining-Date Pro-Rated
                        </Badge>
                      )}
                      {selectedPayslip.payslip.breakdown.autoGenerated && (
                        <Badge variant="outline" className="bg-indigo-50 border-indigo-200 text-indigo-700">
                          Auto-Generated
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="bg-white rounded-lg p-2.5 border border-slate-100">
                      <div className="text-slate-500">Eligible / Month Days</div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {selectedPayslip.payslip.breakdown.eligibleWorkingDays} / {selectedPayslip.payslip.breakdown.monthWorkingDays} d
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {selectedPayslip.payslip.breakdown.holidayDays} holidays, {selectedPayslip.payslip.breakdown.weeklyOffDays} off
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-2.5 border border-slate-100">
                      <div className="text-slate-500">Paid / Paid Leave Days</div>
                      <div className="font-bold text-emerald-700 mt-0.5">
                        {selectedPayslip.payslip.breakdown.paidDays} d ({selectedPayslip.payslip.breakdown.paidLeaveDays} paid leave)
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Unpaid leave: {selectedPayslip.payslip.breakdown.unpaidLeaveDays} d
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-2.5 border border-slate-100">
                      <div className="text-slate-500">Late Marks &amp; Penalty</div>
                      <div className="font-bold text-amber-700 mt-0.5">
                        {selectedPayslip.payslip.breakdown.lateMarks} late → {selectedPayslip.payslip.breakdown.latePenaltyDays} d LOP
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Half-days: {selectedPayslip.payslip.breakdown.halfDays} | Absent: {selectedPayslip.payslip.breakdown.absentDays}
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-2.5 border border-slate-100">
                      <div className="text-slate-500">Quota-Excess &amp; Total LOP</div>
                      <div className="font-bold text-rose-700 mt-0.5">
                        {selectedPayslip.payslip.breakdown.quotaExcessLopDays} d quota LOP ({selectedPayslip.payslip.breakdown.lopDays} d total)
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Full Gross: {formatCurrency(selectedPayslip.payslip.breakdown.fullMonthlyGross)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Net Salary Footer */}
              <div className="flex flex-col sm:flex-row justify-between items-center bg-indigo-50 p-4 rounded-xl border border-indigo-100 mt-6">
                <div>
                  <div className="text-indigo-900 font-bold text-lg">Net Payable Amount</div>
                  <div className="text-indigo-700 text-sm">Amount will be credited to salary account</div>
                </div>
                <div className="text-3xl font-black text-indigo-700 mt-2 sm:mt-0">
                  {formatCurrency(selectedPayslip.payslip.netSalary)}
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="mt-6 border-t pt-4">
            {canMarkPaid && selectedPayslip && selectedPayslip.payslip.status !== 'PAID' && (
              <Button
                variant="outline"
                disabled={payingId === selectedPayslip.payslip.id}
                onClick={() => handleMarkPaid(selectedPayslip.payslip.id)}
                className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 mr-auto"
              >
                {payingId === selectedPayslip.payslip.id ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 mr-1.5" />
                )}
                Mark as PAID
              </Button>
            )}
            <Button variant="outline" onClick={() => setIsViewingPayslip(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Run Payroll Options Dialog */}
      <Dialog open={isRunModalOpen} onOpenChange={setIsRunModalOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>Run Payroll Cycle ({selectedMonth})</DialogTitle>
            <DialogDescription>
              Compute dynamic salaries with working days, attendance, late penalties, leave quotas, and joining-date proration.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleGeneratePayroll} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="payroll-staff-scope" className="text-xs font-semibold text-slate-700">
                Target Scope
              </Label>
              <Select value={runStaffId} onValueChange={setRunStaffId}>
                <SelectTrigger id="payroll-staff-scope" className="h-9 text-sm">
                  <SelectValue placeholder="All Active Staff" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Active Staff ({activeTeachers.length})</SelectItem>
                  {activeTeachers.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name} ({(t as any).employeeCode || t.id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50/70 cursor-pointer">
              <input
                type="checkbox"
                checked={includeUnconfigured}
                onChange={(e) => setIncludeUnconfigured(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <div className="text-xs">
                <div className="font-semibold text-slate-800">Include staff without explicit Salary Structure</div>
                <div className="text-slate-500 mt-0.5">
                  When unchecked, unconfigured employees are safely skipped and listed in Skipped Diagnostics.
                </div>
              </div>
            </label>

            <div className="space-y-1.5">
              <Label htmlFor="payroll-run-notes" className="text-xs font-semibold text-slate-700">
                Run Notes (Optional)
              </Label>
              <Input
                id="payroll-run-notes"
                value={runNotes}
                onChange={(e) => setRunNotes(e.target.value)}
                placeholder="e.g. Monthly salary run + Diwali adjustment"
                className="h-9 text-sm"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setIsRunModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={running} className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5">
                {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}
                {running ? 'Generating...' : runStaffId === 'ALL' ? 'Generate All Payslips' : 'Generate Single Payslip'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Skipped Staff Diagnostics Dialog */}
      <Dialog open={isSkippedOpen} onOpenChange={setIsSkippedOpen}>
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-800">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              Skipped Staff Diagnostics ({skippedStaffList.length})
            </DialogTitle>
            <DialogDescription>
              Employees listed below were excluded from the payroll run. Configure their Salary Structure in Tab 4 and re-run payroll.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[320px] overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {skippedStaffList.map((item, idx) => (
              <div key={`${item.staffId}-${idx}`} className="p-3 flex items-start justify-between gap-3 bg-white">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{item.staffName}</div>
                  <div className="text-xs text-slate-500">ID: {item.staffId}{item.month ? ` • Month: ${item.month}` : ''}</div>
                </div>
                <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200 text-xs whitespace-normal text-left">
                  {item.reason}
                </Badge>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSkippedOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
