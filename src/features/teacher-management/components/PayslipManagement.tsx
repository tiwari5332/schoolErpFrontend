import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Search, FileText, Download, PlayCircle, Eye, Building2, CheckCircle2, Loader2, CalendarClock } from "lucide-react";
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

interface PayslipManagementProps {
  teachers: Teacher[];
}

export function PayslipManagement({ teachers }: PayslipManagementProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [payslips, setPayslips] = useState<PayrollRunDTO[]>([]);
  const [calendarMeta, setCalendarMeta] = useState<{ totalWorkingDays: number; holidayDays: number; weeklyOffDays: number } | null>(null);
  const [scheduleInfo, setScheduleInfo] = useState<{
    payrollConfig: PayrollConfigDTO;
    nextRunDate: string;
    nextTargetMonth: string;
    lastAutoRun: { month: string; triggerDate: string; generatedCount: number; ranAt: string } | null;
  } | null>(null);
  const [schoolName, setSchoolName] = useState('School Administration');
  const [loadedMonth, setLoadedMonth] = useState('');
  const loading = Boolean(selectedMonth && loadedMonth !== selectedMonth);
  const [running, setRunning] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [selectedPayslip, setSelectedPayslip] = useState<{ teacher: Teacher; payslip: PayrollRunDTO } | null>(null);
  const [isViewingPayslip, setIsViewingPayslip] = useState(false);

  useEffect(() => {
    let cancelled = false;
    teacherService
      .getPayrollRuns({ month: selectedMonth })
      .then((list) => {
        if (!cancelled) setPayslips(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setPayslips([]);
      })
      .finally(() => {
        if (!cancelled) setLoadedMonth(selectedMonth);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedMonth]);

  useEffect(() => {
    import('@/store').then(({ useSchoolStore }) => {
      useSchoolStore.getState().fetchSchoolProfileOnce().then((s) => {
        if (s?.name) setSchoolName(s.name);
      }).catch(() => {});
    });

    teacherService
      .getPayrollSchedule()
      .then((sched) => setScheduleInfo(sched))
      .catch(() => {});
  }, []);

  const filteredTeachers = teachers.filter(teacher =>
    teacher.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    teacher.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    String((teacher as any).employeeCode || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 7;

  const totalPages = Math.max(1, Math.ceil(filteredTeachers.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredTeachers.length);
  const paginatedTeachers = filteredTeachers.slice(startIndex, endIndex);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
  };

  const handleGeneratePayroll = async () => {
    try {
      setRunning(true);
      const result = await teacherService.generatePayrollRun({ month: selectedMonth });
      setPayslips(Array.isArray(result.items) ? result.items : []);
      if (result.calendar) setCalendarMeta(result.calendar);
      const skippedCount = Number(result.skippedUnconfiguredCount || 0);
      if (skippedCount > 0) {
        toast.success(
          `Processed ${result.generatedCount} payslip(s) for ${selectedMonth}. Skipped ${skippedCount} staff without a Salary Structure.`,
        );
      } else {
        toast.success(`Processed ${result.generatedCount} dynamic payslip(s) for ${selectedMonth}.`);
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to generate payroll.');
    } finally {
      setRunning(false);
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
    } catch (e: any) {
      toast.error(e?.message || 'Failed to mark payslip as paid.');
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
      `Month Working Days: ${payslip.workingDays} | Paid Days: ${payslip.presentDays} | Paid Leave: ${bd?.paidLeaveDays ?? 0} | LOP Days: ${payslip.lopDays}`,
      14,
      55,
    );

    const fixedDed = bd?.fixedDeductions ?? payslip.deductions;
    const lopDed = bd?.lopDeduction ?? 0;

    autoTable(doc, {
      startY: 62,
      head: [['Component', 'Category', 'Amount (INR)']],
      body: [
        ['Basic Pay (Pro-Rated Eligible)', 'Earnings', payslip.basicSalary.toLocaleString('en-IN')],
        ['Allowances (HRA, TA, DA)', 'Earnings', payslip.allowances.toLocaleString('en-IN')],
        ['Gross Earned Salary', 'Earnings Total', payslip.grossSalary.toLocaleString('en-IN')],
        ['Statutory Deductions (PF, PT, TDS)', 'Deductions', `-${fixedDed.toLocaleString('en-IN')}`],
        ['Loss of Pay (Unpaid / Absence / Half-Day)', 'Deductions', `-${lopDed.toLocaleString('en-IN')}`],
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

  const getPayslipForTeacher = (teacherId: string) => {
    return payslips.find(p => p.staffId === teacherId && p.month === selectedMonth);
  };

  return (
    <Card className="border-0 shadow-xl hover-lift glass-card">
      <CardHeader className="pb-4 border-b border-slate-100">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-indigo-100 rounded-lg flex items-center justify-center">
              <FileText className="h-5 w-5 text-indigo-600" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-slate-800">
                Payroll & Payslips
              </CardTitle>
              <CardDescription className="text-sm text-slate-500">
                Generate and manage monthly employee payslips
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search employee..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-10 w-full sm:w-[200px] border-2 border-slate-200 focus:border-indigo-300 focus:ring-indigo-100 transition-all duration-200"
              />
            </div>
            <Input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-10 w-full sm:w-[150px] border-2 border-slate-200 focus:border-indigo-300"
            />
            <Button
              onClick={handleGeneratePayroll}
              disabled={running}
              className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 shadow-md shadow-indigo-200"
            >
              {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}
              {running ? 'Processing...' : 'Run Payroll'}
            </Button>
          </div>
        </div>

        {/* School Auto-Payroll Schedule & Calendar Summary Strip */}
        {(scheduleInfo || calendarMeta) && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs">
            <div className="flex items-center gap-2 text-indigo-900">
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
            {calendarMeta && (
              <div className="flex items-center gap-2 text-[11px] font-medium text-indigo-800">
                <Badge variant="outline" className="bg-white border-indigo-200">
                  {calendarMeta.totalWorkingDays} Working Days
                </Badge>
                <Badge variant="outline" className="bg-white border-indigo-200">
                  {calendarMeta.holidayDays} Holidays Excluded
                </Badge>
              </div>
            )}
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
                const payslip = getPayslipForTeacher(teacher.id);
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
                          {payslip.status !== 'PAID' && (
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
                    className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
                {Array.from({ length: totalPages }).map((_, idx) => (
                  <PaginationItem key={idx}>
                    <PaginationLink
                      onClick={() => setCurrentPage(idx + 1)}
                      isActive={currentPage === idx + 1}
                      className="cursor-pointer"
                    >
                      {idx + 1}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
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
                    <div className="flex justify-between p-3 border-b text-sm">
                      <span className="text-slate-600">Basic Pay</span>
                      <span className="font-medium text-slate-900">{formatCurrency(selectedPayslip.payslip.basicSalary)}</span>
                    </div>
                    <div className="flex justify-between p-3 border-b text-sm">
                      <span className="text-slate-600">Allowances (HRA, TA, DA)</span>
                      <span className="font-medium text-slate-900">{formatCurrency(selectedPayslip.payslip.allowances)}</span>
                    </div>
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
                    <div className="flex justify-between p-3 border-b text-sm">
                      <span className="text-slate-600">Statutory (PF, Taxes, TDS)</span>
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
                    <div className="flex-grow"></div>
                    <div className="flex justify-between p-3 bg-slate-50 text-sm font-bold border-t">
                      <span className="text-slate-900">Total Deductions</span>
                      <span className="text-rose-600">{formatCurrency(selectedPayslip.payslip.deductions)}</span>
                    </div>
                  </div>
                </div>
              </div>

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
            <Button variant="outline" onClick={() => setIsViewingPayslip(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
