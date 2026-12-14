import React, { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ExportMenu } from '@/core/export/ExportMenu';
import type { ExportReportOptions } from '@/core/export/exportService';
import type { MyStaffAttendanceDTO } from '@/api/services/attendanceService';
import {
  AlertTriangle,
  ChevronLeft,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Save,
  Search,
} from 'lucide-react';
import type {
  AttendanceExportSchoolInfo,
  AttendanceTarget,
  NotifyParentsMode,
  StaffDailyRowState,
  StudentDailyRowState,
  UiAttStatus,
} from '../types';
import {
  formatMarkedTimestamp,
  getStatusBadgeClasses,
  NOTIFY_PARENTS_MODE_OPTIONS,
} from '../utils/attendanceHelpers';

interface DailyRollCallTabProps {
  target: AttendanceTarget;
  selectedDate: string;
  activeClassLabel: string;
  selectedDepartment: string;
  departments: string[];
  onDepartmentChange: (dept: string) => void;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  isHoliday: boolean;
  isSheetMarked: boolean;
  markedByName?: string | null;
  markedAt?: string | null;
  isDirty: boolean;
  isLoading: boolean;
  isSaving: boolean;
  canMarkStudents: boolean;
  canMarkStaff: boolean;
  studentRows: StudentDailyRowState[];
  staffRows: StaffDailyRowState[];
  notifyParentsMode: NotifyParentsMode;
  onNotifyParentsModeChange: (mode: NotifyParentsMode) => void;
  notifyTeachers: boolean;
  onNotifyTeachersChange: (val: boolean) => void;
  notifyStaff: boolean;
  onNotifyStaffChange: (val: boolean) => void;
  myStaffAttendance?: MyStaffAttendanceDTO;
  isPunching: boolean;
  schoolInfo: AttendanceExportSchoolInfo;
  generatedBy: string;
  onBackToOverview: () => void;
  onStudentStatusChange: (studentId: string, status: UiAttStatus) => void;
  onStudentRemarkChange: (studentId: string, remark: string) => void;
  onStaffRowChange: (
    staffId: string,
    patch: Partial<Pick<StaffDailyRowState, 'status' | 'checkIn' | 'checkOut' | 'remark'>>,
  ) => void;
  onMarkAll: (status: 'Present' | 'Absent') => void;
  onSaveAttendance: (convertUnmarkedToPresent: boolean) => Promise<void>;
  onSelfPunch: (action: 'CHECK_IN' | 'CHECK_OUT') => void;
}

const STUDENT_STATUS_FILTERS: Array<'All' | UiAttStatus> = [
  'All',
  'Present',
  'Absent',
  'Late',
  'Half Day',
  'Not Marked',
];

const STAFF_STATUS_FILTERS: Array<'All' | UiAttStatus> = [
  'All',
  'Present',
  'Absent',
  'Half Day',
  'Leave',
  'Not Marked',
];

export function DailyRollCallTab({
  target,
  selectedDate,
  activeClassLabel,
  selectedDepartment,
  departments,
  onDepartmentChange,
  searchTerm,
  onSearchChange,
  isHoliday,
  isSheetMarked,
  markedByName,
  markedAt,
  isDirty,
  isLoading,
  isSaving,
  canMarkStudents,
  canMarkStaff,
  studentRows,
  staffRows,
  notifyParentsMode,
  onNotifyParentsModeChange,
  notifyTeachers,
  onNotifyTeachersChange,
  notifyStaff,
  onNotifyStaffChange,
  myStaffAttendance,
  isPunching,
  schoolInfo,
  generatedBy,
  onBackToOverview,
  onStudentStatusChange,
  onStudentRemarkChange,
  onStaffRowChange,
  onMarkAll,
  onSaveAttendance,
  onSelfPunch,
}: DailyRollCallTabProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | UiAttStatus>('All');
  const [confirmUnmarkedOpen, setConfirmUnmarkedOpen] = useState(false);

  const canMarkCurrent = target === 'students' ? canMarkStudents : canMarkStaff;

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return studentRows.filter((rec) => {
      if (statusFilter !== 'All' && rec.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rec.name.toLowerCase().includes(q) ||
        rec.rollNo.toLowerCase().includes(q) ||
        rec.remark.toLowerCase().includes(q)
      );
    });
  }, [studentRows, searchTerm, statusFilter]);

  const filteredStaff = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return staffRows.filter((rec) => {
      if (selectedDepartment !== 'all' && rec.department !== selectedDepartment) return false;
      if (statusFilter !== 'All' && rec.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rec.name.toLowerCase().includes(q) ||
        rec.empCode.toLowerCase().includes(q) ||
        rec.designation.toLowerCase().includes(q) ||
        rec.department.toLowerCase().includes(q)
      );
    });
  }, [staffRows, selectedDepartment, searchTerm, statusFilter]);

  const unmarkedCount = useMemo(() => {
    const list = target === 'students' ? studentRows : staffRows;
    return list.filter((r) => r.status === 'Not Marked').length;
  }, [target, studentRows, staffRows]);

  const resolvedMarkedTime = useMemo(() => {
    if (markedAt) return formatMarkedTimestamp(markedAt);
    const firstMarked = (target === 'students' ? studentRows : staffRows).find((r) => r.markedAt);
    return formatMarkedTimestamp(firstMarked?.markedAt);
  }, [markedAt, target, studentRows, staffRows]);

  const handleSaveClick = async () => {
    if (!canMarkCurrent) return;
    if (unmarkedCount > 0) {
      setConfirmUnmarkedOpen(true);
      return;
    }
    await onSaveAttendance(false);
  };

  const getExportOptions = (): Omit<ExportReportOptions, 'format'> => {
    if (target === 'students') {
      return {
        title: `Daily Student Attendance Register`,
        reportKey: `student_daily_attendance_${selectedDate}`,
        filtersApplied: {
          Date: selectedDate,
          Section: activeClassLabel || 'All',
          Status: statusFilter,
        },
        columns: [
          { header: 'Roll No', key: 'rollNo', width: 10 },
          { header: 'Student Name', key: 'name', width: 26 },
          { header: 'Status', key: 'status', width: 14 },
          { header: 'Remark', key: 'remark', width: 28 },
          { header: 'Marked At', key: 'markedAt', width: 14 },
        ],
        rows: filteredStudents.map((r) => ({
          rollNo: r.rollNo || '—',
          name: r.name,
          status: r.status,
          remark: r.remark || '—',
          markedAt: formatMarkedTimestamp(r.markedAt) || '—',
        })),
        school: schoolInfo,
        generatedBy,
      };
    }

    return {
      title: `Daily Staff Attendance Register`,
      reportKey: `staff_daily_attendance_${selectedDate}`,
      filtersApplied: {
        Date: selectedDate,
        Department: selectedDepartment === 'all' ? 'All Departments' : selectedDepartment,
        Status: statusFilter,
      },
      columns: [
        { header: 'Emp Code', key: 'empCode', width: 14 },
        { header: 'Staff Name', key: 'name', width: 24 },
        { header: 'Department', key: 'department', width: 18 },
        { header: 'Designation', key: 'designation', width: 18 },
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Check-In', key: 'checkIn', width: 12 },
        { header: 'Check-Out', key: 'checkOut', width: 12 },
        { header: 'Source', key: 'source', width: 14 },
        { header: 'Remark', key: 'remark', width: 24 },
      ],
      rows: filteredStaff.map((r) => ({
        empCode: r.empCode || '—',
        name: r.name,
        department: r.department || '—',
        designation: r.designation || '—',
        status: r.status,
        checkIn: r.checkIn || '—',
        checkOut: r.checkOut || '—',
        source: r.source || 'MANUAL',
        remark: r.remark || '—',
      })),
      school: schoolInfo,
      generatedBy,
    };
  };

  const statusFilters = target === 'students' ? STUDENT_STATUS_FILTERS : STAFF_STATUS_FILTERS;

  return (
    <div className="space-y-4">
      {isHoliday && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-center gap-3 text-amber-900">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
          <div className="text-xs">
            <span className="font-bold">Scheduled Holiday ({selectedDate}):</span> Calendar marks this date as a holiday. Review carefully before submitting attendance.
          </div>
        </div>
      )}

      {/* Header + Status Badges */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToOverview}
            className="flex items-center gap-1 text-sm font-semibold text-slate-700 hover:text-indigo-600"
          >
            <ChevronLeft className="h-4 w-4" /> Overview
          </button>

          <Badge
            variant="outline"
            className={
              isSheetMarked
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]'
                : 'bg-amber-50 text-amber-700 border-amber-200 text-[11px]'
            }
          >
            {isSheetMarked ? 'Submitted for Date' : 'Not Submitted Yet'}
          </Badge>

          {(markedByName || resolvedMarkedTime) && (
            <Badge variant="outline" className="bg-slate-50 text-slate-600 border-slate-200 text-[11px]">
              {markedByName ? `Marked by ${markedByName}` : 'Last marked'}
              {resolvedMarkedTime ? ` • ${resolvedMarkedTime}` : ''}
            </Badge>
          )}

          {isDirty && (
            <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[11px]">
              Unsaved Changes
            </Badge>
          )}
        </div>

        {/* Search + Department (Staff) */}
        <div className="flex flex-wrap items-center gap-2">
          {target === 'staff' && (
            <Select value={selectedDepartment} onValueChange={onDepartmentChange}>
              <SelectTrigger className="h-9 w-[170px] rounded-xl text-xs border-slate-200 bg-white">
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className="relative w-56">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder={
                target === 'students'
                  ? 'Search student or roll no...'
                  : 'Search name, code, designation...'
              }
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 rounded-xl h-9 text-xs bg-white"
            />
          </div>

          <ExportMenu getExportOptions={getExportOptions} />
        </div>
      </div>

      {/* Staff Self Check-In / Check-Out Bar */}
      {target === 'staff' && (
        <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200 gap-1">
              <MapPin className="h-3 w-3" />
              {myStaffAttendance?.campusGeofence?.lat != null
                ? `${myStaffAttendance.campusGeofence.name} (${myStaffAttendance.campusGeofence.radiusMeters}m GPS)`
                : 'Self Punch (Web)'}
            </Badge>
            <span className="text-slate-600">
              Today:{' '}
              <strong className="text-slate-800">
                {myStaffAttendance?.today?.punchedIn
                  ? `In ${myStaffAttendance.today.punchInTime}${
                      myStaffAttendance.today.punchOutTime
                        ? ` • Out ${myStaffAttendance.today.punchOutTime}`
                        : ' (Active)'
                    }`
                  : 'Not Checked In'}
              </strong>
            </span>
          </div>

          {canMarkStaff && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPunching}
                onClick={() => onSelfPunch('CHECK_IN')}
                className="h-8 rounded-xl text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50 gap-1.5"
              >
                {isPunching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
                Self Check-In
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPunching}
                onClick={() => onSelfPunch('CHECK_OUT')}
                className="h-8 rounded-xl text-xs border-slate-200 text-slate-700 hover:bg-slate-50 gap-1.5"
              >
                {isPunching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
                Self Check-Out
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* Status Filter Pills + Bulk Action Bar */}
      <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {statusFilters.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all border ${
                  statusFilter === st
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {canMarkCurrent && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() => onMarkAll('Present')}
                disabled={isLoading || (target === 'students' ? studentRows.length === 0 : staffRows.length === 0)}
                size="sm"
                variant="outline"
                className="rounded-xl text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50 h-8"
              >
                Mark All Present
              </Button>
              <Button
                type="button"
                onClick={() => onMarkAll('Absent')}
                disabled={isLoading || (target === 'students' ? studentRows.length === 0 : staffRows.length === 0)}
                size="sm"
                variant="outline"
                className="rounded-xl text-xs border-rose-200 text-rose-700 hover:bg-rose-50 h-8"
              >
                Mark All Absent
              </Button>
              <Button
                type="button"
                onClick={handleSaveClick}
                disabled={
                  isSaving ||
                  isLoading ||
                  (target === 'students' ? studentRows.length === 0 : staffRows.length === 0)
                }
                size="sm"
                className="rounded-xl text-xs bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 h-8 shadow-sm"
              >
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {target === 'students' ? 'Save Attendance' : 'Save All'}
              </Button>
            </div>
          )}
        </div>

        {/* Notification Controls Bar */}
        {canMarkCurrent && (
          <div className="flex flex-wrap items-center gap-4 pt-2.5 border-t border-slate-100 text-xs text-slate-600">
            {target === 'students' ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-700">Notify Parents:</span>
                  <Select
                    value={notifyParentsMode}
                    onValueChange={(v) => onNotifyParentsModeChange(v as NotifyParentsMode)}
                  >
                    <SelectTrigger className="h-8 w-[240px] rounded-xl text-xs border-slate-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {NOTIFY_PARENTS_MODE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <Switch
                    checked={notifyTeachers}
                    onCheckedChange={onNotifyTeachersChange}
                    aria-label="Notify Class Teacher"
                  />
                  <span className="font-medium text-slate-700">Notify Class &amp; Subject Teachers</span>
                </label>
              </>
            ) : (
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <Switch
                  checked={notifyStaff}
                  onCheckedChange={onNotifyStaffChange}
                  aria-label="Notify Marked Staff"
                />
                <span className="font-medium text-slate-700">
                  Notify Marked Staff ({notifyStaff ? 'In-App Alert Enabled' : 'Off'})
                </span>
              </label>
            )}
          </div>
        )}
      </Card>

      {/* Main Roll Call Table */}
      <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin inline mr-2 text-indigo-600" />
            Loading attendance register...
          </div>
        ) : target === 'students' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Roll No</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-center">Mark</th>
                  <th className="py-3 px-4">Remark</th>
                  <th className="py-3 px-4 text-right">Marked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-xs text-slate-400">
                      No students match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 text-xs font-mono text-slate-500">
                        {st.rollNo || '—'}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-800 text-xs whitespace-nowrap">
                        {st.name}
                      </td>
                      <td className="py-2.5 px-4 text-xs">
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${getStatusBadgeClasses(st.status)}`}
                        >
                          {st.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center justify-center gap-1">
                          {(['Present', 'Absent', 'Late', 'Half Day'] as UiAttStatus[]).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              disabled={!canMarkStudents}
                              onClick={() => onStudentStatusChange(st.studentId, opt)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed ${
                                st.status === opt
                                  ? opt === 'Present'
                                    ? 'bg-emerald-600 text-white'
                                    : opt === 'Absent'
                                      ? 'bg-rose-600 text-white'
                                      : opt === 'Late'
                                        ? 'bg-amber-500 text-white'
                                        : 'bg-sky-600 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <Input
                          value={st.remark}
                          disabled={!canMarkStudents}
                          onChange={(e) => onStudentRemarkChange(st.studentId, e.target.value)}
                          placeholder={canMarkStudents ? 'Add remark...' : '—'}
                          className="h-8 min-w-[160px] text-xs rounded-lg border-slate-200"
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right text-[11px] text-slate-400 whitespace-nowrap">
                        {formatMarkedTimestamp(st.markedAt) || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Emp Code</th>
                  <th className="py-3 px-4">Staff Name</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4 text-center">Mark</th>
                  <th className="py-3 px-4">Check-In</th>
                  <th className="py-3 px-4">Check-Out</th>
                  <th className="py-3 px-4">Remark</th>
                  <th className="py-3 px-4 text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStaff.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-10 text-xs text-slate-400">
                      No staff members match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredStaff.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                        {st.empCode}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-800 text-xs">{st.name}</div>
                        <div className="text-[11px] text-slate-400">{st.designation}</div>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 text-[10px]">
                          {st.department}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center justify-center gap-1">
                          {(['Present', 'Absent', 'Half Day', 'Leave'] as UiAttStatus[]).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              disabled={!canMarkStaff}
                              onClick={() => onStaffRowChange(st.staffId, { status: opt })}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed ${
                                st.status === opt
                                  ? opt === 'Present'
                                    ? 'bg-emerald-600 text-white'
                                    : opt === 'Absent'
                                      ? 'bg-rose-600 text-white'
                                      : opt === 'Half Day'
                                        ? 'bg-sky-600 text-white'
                                        : 'bg-indigo-600 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <Input
                          type="time"
                          value={st.checkIn}
                          disabled={!canMarkStaff}
                          onChange={(e) => onStaffRowChange(st.staffId, { checkIn: e.target.value })}
                          className="h-8 w-[108px] text-xs rounded-lg border-slate-200"
                        />
                      </td>
                      <td className="py-2.5 px-4">
                        <Input
                          type="time"
                          value={st.checkOut}
                          disabled={!canMarkStaff}
                          onChange={(e) => onStaffRowChange(st.staffId, { checkOut: e.target.value })}
                          className="h-8 w-[108px] text-xs rounded-lg border-slate-200"
                        />
                      </td>
                      <td className="py-2.5 px-4">
                        <Input
                          value={st.remark}
                          disabled={!canMarkStaff}
                          onChange={(e) => onStaffRowChange(st.staffId, { remark: e.target.value })}
                          placeholder={canMarkStaff ? 'Remark / GPS note...' : '—'}
                          className="h-8 min-w-[155px] text-xs rounded-lg border-slate-200"
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <Badge
                          variant="outline"
                          className={
                            st.source === 'MOBILE_GPS'
                              ? 'bg-sky-50 text-sky-700 border-sky-200 text-[10px]'
                              : st.source === 'WEB'
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px]'
                                : 'bg-slate-50 text-slate-600 border-slate-200 text-[10px]'
                          }
                        >
                          {st.source || (st.status === 'Not Marked' ? 'UNMARKED' : 'MANUAL')}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Unmarked Confirmation Guard */}
      <AlertDialog open={confirmUnmarkedOpen} onOpenChange={setConfirmUnmarkedOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unmarked Records Found ({unmarkedCount})</AlertDialogTitle>
            <AlertDialogDescription>
              {unmarkedCount} {target === 'students' ? 'student' : 'staff'} record(s) on{' '}
              <strong>{selectedDate}</strong> are still marked as <strong>Not Marked</strong>. Would you like to mark those remaining rows as <strong>Present</strong> and save?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Review Register</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmUnmarkedOpen(false);
                void onSaveAttendance(true);
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              Mark Unmarked Present &amp; Save
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
