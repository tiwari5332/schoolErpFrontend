import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from '@/components/ui/badge';
import { Search, Save, CheckCircle2, CalendarDays, ClipboardList, Loader2, RefreshCw, AlertTriangle } from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Teacher } from '../constants';
import teacherService, {
  StaffAttendanceRecordDTO,
  StaffMonthlyAttendanceDTO,
} from '@/api/services/teacherService';
import { isCancelledError } from '@/api/httpClient';
import { syncAfterMutation } from '@/api/crossModuleSync';
import { usePermission } from '@/shared/hooks/usePermission';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { toast } from '@/components/ui/Toast';

interface TeacherAttendanceTableProps {
  teachers: Teacher[];
  canMark?: boolean;
}

type ApiStaffStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'ON_LEAVE';

interface DailyRowState {
  staffId: string;
  name: string;
  department: string;
  employeeCode: string;
  avatar?: string;
  status: ApiStaffStatus;
  checkIn: string;
  checkOut: string;
  remark: string;
  source: string | null;
}

function getStatusBadgeClass(status: ApiStaffStatus): string {
  switch (status) {
    case 'PRESENT':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'ABSENT':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'HALF_DAY':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'ON_LEAVE':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
}

function formatStatusLabel(status: ApiStaffStatus): string {
  switch (status) {
    case 'PRESENT':
      return 'Present';
    case 'ABSENT':
      return 'Absent';
    case 'HALF_DAY':
      return 'Half Day';
    case 'ON_LEAVE':
      return 'On Leave';
    default:
      return status;
  }
}

function getMonthMarkPill(mark?: string): { code: string; className: string; title: string } {
  const up = String(mark || '').toUpperCase();
  if (up === 'PRESENT') {
    return { code: 'P', className: 'bg-emerald-100 text-emerald-800 border-emerald-200', title: 'Present' };
  }
  if (up === 'ABSENT') {
    return { code: 'A', className: 'bg-rose-100 text-rose-800 border-rose-200', title: 'Absent' };
  }
  if (up === 'HALF_DAY') {
    return { code: 'HD', className: 'bg-amber-100 text-amber-800 border-amber-200', title: 'Half Day' };
  }
  if (up === 'ON_LEAVE' || up === 'LEAVE') {
    return { code: 'L', className: 'bg-blue-100 text-blue-800 border-blue-200', title: 'On Leave' };
  }
  return { code: '·', className: 'bg-slate-50 text-slate-300 border-slate-100', title: 'Not Marked' };
}

export function TeacherAttendanceTable({ teachers, canMark: canMarkProp }: TeacherAttendanceTableProps) {
  const { can } = usePermission();
  const canMark = canMarkProp ?? can('attendance.staff.mark');

  const [viewMode, setViewMode] = useState<'daily' | 'monthly'>('daily');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 250);

  // Daily roll call state
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [loadedDate, setLoadedDate] = useState('');
  const [isDateMarked, setIsDateMarked] = useState(false);
  const [isDateHoliday, setIsDateHoliday] = useState(false);
  const dailyLoading = viewMode === 'daily' && loadedDate !== selectedDate;
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [apiRecords, setApiRecords] = useState<StaffAttendanceRecordDTO[]>([]);
  const [editsByStaff, setEditsByStaff] = useState<
    Record<string, { status: ApiStaffStatus; checkIn: string; checkOut: string; remark: string }>
  >({});
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Monthly register state
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [loadedMonth, setLoadedMonth] = useState('');
  const [manualMonthlyLoading, setManualMonthlyLoading] = useState(false);
  const monthlyLoading = viewMode === 'monthly' && (manualMonthlyLoading || loadedMonth !== selectedMonth);
  const [monthlyData, setMonthlyData] = useState<StaffMonthlyAttendanceDTO | null>(null);

  const loadDailyAttendance = useCallback(async (date: string) => {
    try {
      const data = await teacherService.getStaffAttendance(date);
      setIsDateMarked(data.isMarked);
      setIsDateHoliday(Boolean(data.isHoliday));
      setApiRecords(data.records);
      setEditsByStaff({});
      setIsDirty(false);
    } catch (err) {
      if (!isCancelledError(err)) {
        setApiRecords([]);
        setIsDateHoliday(false);
      }
    } finally {
      setLoadedDate(date);
    }
  }, []);

  const loadMonthlyAttendance = useCallback(async (month: string) => {
    try {
      setManualMonthlyLoading(true);
      const data = await teacherService.getStaffMonthlyAttendance(month);
      setMonthlyData(data);
    } catch (err) {
      if (!isCancelledError(err)) {
        setMonthlyData(null);
      }
    } finally {
      setLoadedMonth(month);
      setManualMonthlyLoading(false);
    }
  }, []);

  useEffect(() => {
    if (viewMode !== 'daily') return;
    const controller = new AbortController();
    teacherService
      .getStaffAttendance(selectedDate, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setIsDateMarked(data.isMarked);
        setIsDateHoliday(Boolean(data.isHoliday));
        setApiRecords(data.records);
        setEditsByStaff({});
        setIsDirty(false);
      })
      .catch((err) => {
        if (!isCancelledError(err) && !controller.signal.aborted) {
          setApiRecords([]);
          setIsDateHoliday(false);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedDate(selectedDate);
      });
    return () => controller.abort();
  }, [viewMode, selectedDate]);

  useEffect(() => {
    if (viewMode !== 'monthly') return;
    const controller = new AbortController();
    teacherService
      .getStaffMonthlyAttendance(selectedMonth, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setMonthlyData(data);
      })
      .catch((err) => {
        if (!isCancelledError(err) && !controller.signal.aborted) {
          setMonthlyData(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedMonth(selectedMonth);
      });
    return () => controller.abort();
  }, [viewMode, selectedMonth]);

  const dailyRows = useMemo<DailyRowState[]>(() => {
    const teacherMap = new Map<string, Teacher>();
    for (const t of teachers || []) {
      if (t?.id) teacherMap.set(t.id, t);
    }

    const apiMap = new Map<string, StaffAttendanceRecordDTO>();
    for (const r of apiRecords) {
      if (r?.staffId) apiMap.set(r.staffId, r);
    }

    const allIds = Array.from(new Set([...apiMap.keys(), ...teacherMap.keys()]));
    return allIds.map((staffId) => {
      const t = teacherMap.get(staffId);
      const r = apiMap.get(staffId);
      const edit = editsByStaff[staffId];

      return {
        staffId,
        name: t?.name || r?.name || 'Staff Member',
        department:
          r?.department ||
          (typeof t?.department === 'object' && t?.department
            ? (t.department as any).name || 'General'
            : String(t?.department || 'General')),
        employeeCode: String(r?.employeeCode || (t as any)?.employeeCode || staffId),
        avatar: t?.avatar,
        status: edit?.status ?? (r?.status || 'PRESENT'),
        checkIn: edit?.checkIn ?? (r?.checkIn || ''),
        checkOut: edit?.checkOut ?? (r?.checkOut || ''),
        remark: edit?.remark ?? (r?.remark || ''),
        source: r?.source ?? null,
      };
    });
  }, [teachers, apiRecords, editsByStaff]);

  const filteredDailyRows = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return dailyRows;
    return dailyRows.filter(
      (row) =>
        row.name.toLowerCase().includes(q) ||
        row.staffId.toLowerCase().includes(q) ||
        row.employeeCode.toLowerCase().includes(q) ||
        row.department.toLowerCase().includes(q),
    );
  }, [dailyRows, debouncedSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredDailyRows.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredDailyRows.length);
  const paginatedRows = filteredDailyRows.slice(startIndex, endIndex);

  const updateRowField = (
    row: DailyRowState,
    patch: Partial<{ status: ApiStaffStatus; checkIn: string; checkOut: string; remark: string }>,
  ) => {
    setEditsByStaff((prev) => ({
      ...prev,
      [row.staffId]: {
        status: patch.status ?? row.status,
        checkIn: patch.checkIn ?? row.checkIn,
        checkOut: patch.checkOut ?? row.checkOut,
        remark: patch.remark ?? row.remark,
      },
    }));
    setIsDirty(true);
  };

  const handleBulkMarkStatus = (status: ApiStaffStatus) => {
    if (!canMark) return;
    const nextEdits: Record<string, { status: ApiStaffStatus; checkIn: string; checkOut: string; remark: string }> = {
      ...editsByStaff,
    };
    for (const row of filteredDailyRows) {
      nextEdits[row.staffId] = {
        status,
        checkIn: row.checkIn,
        checkOut: row.checkOut,
        remark: row.remark,
      };
    }
    setEditsByStaff(nextEdits);
    setIsDirty(true);
  };

  const handleSaveAllDaily = async () => {
    if (!canMark || dailyRows.length === 0) return;
    try {
      setIsSavingAll(true);
      const summary = await teacherService.markStaffAttendance({
        date: selectedDate,
        records: dailyRows.map((r) => ({
          staffId: r.staffId,
          status: r.status,
          checkIn: r.checkIn.trim() || null,
          checkOut: r.checkOut.trim() || null,
          remark: r.remark.trim() || null,
          ...(r.source ? { source: r.source } : {}),
        })),
      });
      syncAfterMutation('ATTENDANCE');
      toast.success(
        `Saved ${dailyRows.length} staff attendance record(s) — Present: ${summary.present}, Absent: ${summary.absent}, Leave/Half-Day: ${summary.leave}`,
      );
      await loadDailyAttendance(selectedDate);
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to save staff attendance.');
    } finally {
      setIsSavingAll(false);
    }
  };

  const filteredMonthlyStaff = useMemo(() => {
    const list = monthlyData?.staff || [];
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) => s.name.toLowerCase().includes(q) || s.staffId.toLowerCase().includes(q),
    );
  }, [monthlyData, debouncedSearch]);

  return (
    <Card className="border-0 shadow-xl glass-card">
      <CardHeader className="pb-4 border-b border-slate-100 space-y-4">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <CardTitle className="text-lg font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              Staff Attendance &amp; Monthly Register
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Daily staff roll call (with check-in/out times &amp; bulk save) and full monthly attendance matrix
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1 border border-slate-200/70">
              <button
                type="button"
                onClick={() => setViewMode('daily')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  viewMode === 'daily'
                    ? 'bg-white text-indigo-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardList className="h-3.5 w-3.5" />
                Daily Roll Call
              </button>
              <button
                type="button"
                onClick={() => setViewMode('monthly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  viewMode === 'monthly'
                    ? 'bg-white text-indigo-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Monthly Register
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search employee..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-9 h-9 w-full sm:w-[210px] text-xs border-slate-200"
              />
            </div>

            {viewMode === 'daily' ? (
              <>
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="h-9 w-[150px] text-xs border-slate-200"
                />
                <Badge
                  variant="outline"
                  className={
                    isDateMarked
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]'
                      : 'bg-amber-50 text-amber-700 border-amber-200 text-[11px]'
                  }
                >
                  {isDateMarked ? 'Marked for Date' : 'Not Saved Yet'}
                </Badge>
                {isDateHoliday && (
                  <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200 text-[11px] gap-1">
                    <AlertTriangle className="h-3 w-3" /> Holiday
                  </Badge>
                )}
                {isDirty && (
                  <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[11px]">
                    Unsaved Changes
                  </Badge>
                )}
              </>
            ) : (
              <>
                <Input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="h-9 w-[150px] text-xs border-slate-200"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void loadMonthlyAttendance(selectedMonth)}
                  disabled={monthlyLoading}
                  className="h-9 text-xs gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${monthlyLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </>
            )}
          </div>

          {viewMode === 'daily' && canMark && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleBulkMarkStatus('PRESENT')}
                disabled={dailyLoading || filteredDailyRows.length === 0}
                className="h-9 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                Mark All Present
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleBulkMarkStatus('ABSENT')}
                disabled={dailyLoading || filteredDailyRows.length === 0}
                className="h-9 text-xs border-rose-200 text-rose-700 hover:bg-rose-50"
              >
                Mark All Absent
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveAllDaily}
                disabled={isSavingAll || dailyLoading || dailyRows.length === 0}
                className="h-9 text-xs bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 shadow-sm"
              >
                {isSavingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save All Attendance
              </Button>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {viewMode === 'daily' ? (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow className="border-slate-100">
                    <TableHead className="font-medium text-xs text-slate-600 pl-6">Employee</TableHead>
                    <TableHead className="font-medium text-xs text-slate-600">Department</TableHead>
                    <TableHead className="font-medium text-xs text-slate-600">Status</TableHead>
                    <TableHead className="font-medium text-xs text-slate-600">Check-In</TableHead>
                    <TableHead className="font-medium text-xs text-slate-600">Check-Out</TableHead>
                    <TableHead className="font-medium text-xs text-slate-600">Source</TableHead>
                    <TableHead className="font-medium text-xs text-slate-600 pr-6">Remark</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dailyLoading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-12 text-center text-xs text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin inline mr-2 text-indigo-600" />
                        Loading daily staff register...
                      </TableCell>
                    </TableRow>
                  ) : paginatedRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-10 text-center text-xs text-slate-400">
                        No employees found for this date.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedRows.map((row) => (
                      <TableRow key={row.staffId} className="border-slate-100 hover:bg-slate-50/50 transition-colors">
                        <TableCell className="pl-6">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8 ring-1 ring-slate-200">
                              <AvatarImage src={row.avatar} />
                              <AvatarFallback className="gradient-indigo text-white font-medium text-xs">
                                {row.name.split(' ').filter(Boolean).map((n) => n[0]).join('').slice(0, 2).toUpperCase() || 'S'}
                              </AvatarFallback>
                            </Avatar>
                            <div className="space-y-0.5">
                              <div className="font-medium text-xs text-slate-900">{row.name}</div>
                              <div className="text-[11px] text-slate-500">{row.employeeCode}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 text-[11px]">
                            {row.department}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {canMark ? (
                            <Select
                              value={row.status}
                              onValueChange={(val: ApiStaffStatus) => updateRowField(row, { status: val })}
                            >
                              <SelectTrigger className={`w-[125px] h-8 text-xs border ${getStatusBadgeClass(row.status)}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="PRESENT">Present</SelectItem>
                                <SelectItem value="ABSENT">Absent</SelectItem>
                                <SelectItem value="HALF_DAY">Half Day</SelectItem>
                                <SelectItem value="ON_LEAVE">On Leave</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge variant="outline" className={`${getStatusBadgeClass(row.status)} text-xs`}>
                              {formatStatusLabel(row.status)}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Input
                            type="time"
                            value={row.checkIn}
                            disabled={!canMark}
                            onChange={(e) => updateRowField(row, { checkIn: e.target.value })}
                            className="h-8 w-[112px] text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="time"
                            value={row.checkOut}
                            disabled={!canMark}
                            onChange={(e) => updateRowField(row, { checkOut: e.target.value })}
                            className="h-8 w-[112px] text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              row.source === 'MOBILE_GPS'
                                ? 'bg-sky-50 text-sky-700 border-sky-200 text-[10px]'
                                : row.source === 'WEB'
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px]'
                                  : 'bg-slate-50 text-slate-600 border-slate-200 text-[10px]'
                            }
                          >
                            {row.source || 'MANUAL'}
                          </Badge>
                        </TableCell>
                        <TableCell className="pr-6">
                          <Input
                            placeholder="Optional remark..."
                            value={row.remark}
                            disabled={!canMark}
                            onChange={(e) => updateRowField(row, { remark: e.target.value })}
                            className="h-8 min-w-[140px] text-xs"
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {filteredDailyRows.length > 0 && (
              <div className="py-4 border-t border-slate-100 flex items-center justify-between px-6">
                <div className="text-xs text-slate-500">
                  Showing {startIndex + 1} to {endIndex} of {filteredDailyRows.length} entries
                </div>
                <Pagination className="w-auto mx-0">
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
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
                        onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                        className={safePage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-3">
            <div className="px-6 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">P = Present</Badge>
                <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 text-[10px]">A = Absent</Badge>
                <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px]">HD = Half Day</Badge>
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[10px]">L = On Leave</Badge>
              </div>
              <span>{filteredMonthlyStaff.length} staff member(s)</span>
            </div>

            {monthlyLoading ? (
              <div className="py-12 text-center text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin inline mr-2 text-indigo-600" />
                Loading monthly staff register ({selectedMonth})...
              </div>
            ) : !monthlyData || filteredMonthlyStaff.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                No staff attendance data available for {selectedMonth}.
              </div>
            ) : (
              <div className="overflow-x-auto border-t border-slate-100">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="sticky left-0 z-10 bg-slate-50 py-2.5 px-4 text-left font-semibold min-w-[180px] border-r border-slate-200">
                        Staff Member
                      </th>
                      {monthlyData.days.map((day) => (
                        <th key={day} className="py-2 px-1.5 text-center font-mono text-[10px] min-w-[28px]">
                          {day.slice(-2)}
                        </th>
                      ))}
                      <th className="py-2.5 px-3 text-right font-semibold border-l border-slate-200">Present</th>
                      <th className="py-2.5 px-3 text-right font-semibold">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMonthlyStaff.map((row) => (
                      <tr key={row.staffId} className="hover:bg-slate-50/70">
                        <td className="sticky left-0 z-10 bg-white py-2 px-4 font-medium text-slate-900 border-r border-slate-200 whitespace-nowrap">
                          {row.name}
                        </td>
                        {monthlyData.days.map((day) => {
                          const pill = getMonthMarkPill(row.marks?.[day]);
                          return (
                            <td key={day} className="p-1 text-center">
                              <span
                                title={`${day}: ${pill.title}`}
                                className={`inline-flex items-center justify-center h-5 w-5 rounded border text-[9px] font-bold ${pill.className}`}
                              >
                                {pill.code}
                              </span>
                            </td>
                          );
                        })}
                        <td className="py-2 px-3 text-right font-semibold text-emerald-700 border-l border-slate-200">
                          {row.presentCount}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900">
                          {row.percent}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
export default TeacherAttendanceTable;
