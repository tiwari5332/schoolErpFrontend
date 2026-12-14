import React, { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ExportMenu } from '@/core/export/ExportMenu';
import type { ExportReportOptions } from '@/core/export/exportService';
import type {
  LowAttendanceResponseDTO,
  LowAttendanceStudentItemDTO,
} from '@/api/services/attendanceService';
import {
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import type {
  AttendanceExportSchoolInfo,
  AttendanceTarget,
  StaffDailyRowState,
  StudentDailyExceptionRow,
} from '../types';
import { formatMarkedTimestamp, getStatusBadgeClasses } from '../utils/attendanceHelpers';

interface ClassOption {
  id: string;
  name?: string;
  grade?: string;
  sections?: Array<{ id: string; name: string }>;
}

interface AlertsWatchlistTabProps {
  target: AttendanceTarget;
  selectedDate: string;
  activeClassLabel: string;
  canMarkStudents: boolean;
  exceptionScope: 'section' | 'all';
  onExceptionScopeChange: (scope: 'section' | 'all') => void;
  isExceptionsLoading: boolean;
  studentExceptions: StudentDailyExceptionRow[];
  staffExceptions: StaffDailyRowState[];
  // Low-attendance watchlist (Students)
  classes: ClassOption[];
  threshold: number;
  onThresholdChange: (threshold: number) => void;
  watchlistClassId: string;
  onWatchlistClassIdChange: (classId: string) => void;
  watchlistSectionId: string;
  onWatchlistSectionIdChange: (sectionId: string) => void;
  watchlistMonth: string;
  onWatchlistMonthChange: (month: string) => void;
  watchlistPage: number;
  onWatchlistPageChange: (page: number) => void;
  isWatchlistLoading: boolean;
  watchlistData?: LowAttendanceResponseDTO;
  isNotifying: boolean;
  onSendLowAttendanceAlert: (payload: {
    studentIds: string[];
    threshold: number;
    customMessage?: string;
    notifyParents: boolean;
    notifyClassTeacher: boolean;
  }) => Promise<void>;
  schoolInfo: AttendanceExportSchoolInfo;
  generatedBy: string;
}

export function AlertsWatchlistTab({
  target,
  selectedDate,
  activeClassLabel,
  canMarkStudents,
  exceptionScope,
  onExceptionScopeChange,
  isExceptionsLoading,
  studentExceptions,
  staffExceptions,
  classes,
  threshold,
  onThresholdChange,
  watchlistClassId,
  onWatchlistClassIdChange,
  watchlistSectionId,
  onWatchlistSectionIdChange,
  watchlistMonth,
  onWatchlistMonthChange,
  watchlistPage,
  onWatchlistPageChange,
  isWatchlistLoading,
  watchlistData,
  isNotifying,
  onSendLowAttendanceAlert,
  schoolInfo,
  generatedBy,
}: AlertsWatchlistTabProps) {
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStudentIds, setModalStudentIds] = useState<string[]>([]);
  const [customMessage, setCustomMessage] = useState('');
  const [notifyParents, setNotifyParents] = useState(true);
  const [notifyClassTeacher, setNotifyClassTeacher] = useState(true);

  const watchlistItems = useMemo(() => watchlistData?.items || [], [watchlistData]);

  const activeWatchlistClass = useMemo(
    () => classes.find((c) => c.id === watchlistClassId),
    [classes, watchlistClassId],
  );

  // Keep selections scoped to currently visible items cleanly
  const validSelectedIds = useMemo(() => {
    const visibleSet = new Set(watchlistItems.map((i) => i.studentId));
    return selectedStudentIds.filter((id) => visibleSet.has(id));
  }, [selectedStudentIds, watchlistItems]);

  const allOnPageSelected =
    watchlistItems.length > 0 && validSelectedIds.length === watchlistItems.length;

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedStudentIds(watchlistItems.map((i) => i.studentId));
    } else {
      setSelectedStudentIds([]);
    }
  };

  const toggleSelectRow = (studentId: string, checked: boolean) => {
    setSelectedStudentIds((prev) =>
      checked ? Array.from(new Set([...prev, studentId])) : prev.filter((id) => id !== studentId),
    );
  };

  const openNotifyModal = (ids: string[]) => {
    if (!canMarkStudents || ids.length === 0) return;
    setModalStudentIds(ids);
    setCustomMessage('');
    setNotifyParents(true);
    setNotifyClassTeacher(true);
    setModalOpen(true);
  };

  const handleConfirmSend = async () => {
    if (modalStudentIds.length === 0) return;
    await onSendLowAttendanceAlert({
      studentIds: modalStudentIds,
      threshold,
      customMessage: customMessage.trim() || undefined,
      notifyParents,
      notifyClassTeacher,
    });
    setModalOpen(false);
    setSelectedStudentIds((prev) => prev.filter((id) => !modalStudentIds.includes(id)));
  };

  const getDailyExceptionsExportOptions = (): Omit<ExportReportOptions, 'format'> => {
    if (target === 'students') {
      return {
        title: `Student Daily Attendance Exceptions (${selectedDate})`,
        reportKey: `student_exceptions_${selectedDate}`,
        filtersApplied: {
          Date: selectedDate,
          Scope: exceptionScope === 'all' ? 'All Marked Sections' : activeClassLabel || 'Section',
        },
        columns: [
          { header: 'Roll No', key: 'rollNo', width: 10 },
          { header: 'Student Name', key: 'name', width: 24 },
          { header: 'Class / Section', key: 'section', width: 18 },
          { header: 'Status', key: 'status', width: 12 },
          { header: 'Remark', key: 'remark', width: 28 },
          { header: 'Marked At', key: 'markedAt', width: 14 },
        ],
        rows: studentExceptions.map((row) => ({
          rollNo: row.rollNo || '—',
          name: row.name,
          section:
            row.className && row.sectionName
              ? `${row.className} - ${row.sectionName}`
              : activeClassLabel || '—',
          status: row.status,
          remark: row.remark || '—',
          markedAt: formatMarkedTimestamp(row.markedAt) || '—',
        })),
        school: schoolInfo,
        generatedBy,
      };
    }

    return {
      title: `Staff Daily Attendance Exceptions (${selectedDate})`,
      reportKey: `staff_exceptions_${selectedDate}`,
      filtersApplied: { Date: selectedDate },
      columns: [
        { header: 'Emp Code', key: 'empCode', width: 14 },
        { header: 'Staff Name', key: 'name', width: 24 },
        { header: 'Department', key: 'department', width: 18 },
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Check-In', key: 'checkIn', width: 12 },
        { header: 'Remark', key: 'remark', width: 26 },
        { header: 'Marked At', key: 'markedAt', width: 14 },
      ],
      rows: staffExceptions.map((row) => ({
        empCode: row.empCode || '—',
        name: row.name,
        department: row.department || '—',
        status: row.status,
        checkIn: row.checkIn || '—',
        remark: row.remark || '—',
        markedAt: formatMarkedTimestamp(row.markedAt) || '—',
      })),
      school: schoolInfo,
      generatedBy,
    };
  };

  const getWatchlistExportOptions = (): Omit<ExportReportOptions, 'format'> => ({
    title: `Low-Attendance Watchlist (< ${threshold}%)`,
    reportKey: `student_low_attendance_below_${threshold}`,
    filtersApplied: {
      Threshold: `< ${threshold}%`,
      Class:
        watchlistClassId === 'all'
          ? 'All Classes'
          : activeWatchlistClass?.name || activeWatchlistClass?.grade || watchlistClassId,
      Month: watchlistMonth || 'Cumulative',
    },
    columns: [
      { header: 'Roll No', key: 'rollNo', width: 10 },
      { header: 'Admission No', key: 'admissionNo', width: 14 },
      { header: 'Student Name', key: 'name', width: 24 },
      { header: 'Class - Section', key: 'classSection', width: 18 },
      { header: 'Present Days', key: 'presentDays', width: 12, type: 'number' },
      { header: 'Absent Days', key: 'absentDays', width: 12, type: 'number' },
      { header: 'Total Marked', key: 'totalMarked', width: 12, type: 'number' },
      { header: 'Attendance %', key: 'percent', width: 12 },
      { header: 'Guardian Phone', key: 'guardianPhone', width: 16 },
    ],
    rows: watchlistItems.map((item: LowAttendanceStudentItemDTO) => ({
      rollNo: item.rollNo || '—',
      admissionNo: item.admissionNo || '—',
      name: item.name,
      classSection: `${item.className}${item.sectionName ? ` - ${item.sectionName}` : ''}`,
      presentDays: item.presentDays,
      absentDays: item.absentDays,
      totalMarked: item.totalMarked,
      percent: `${item.percent}%`,
      guardianPhone: item.guardianPhone || '—',
    })),
    school: schoolInfo,
    generatedBy,
  });

  return (
    <div className="space-y-6">
      {/* Section A: Daily Exceptions */}
      <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              Daily Exceptions ({selectedDate})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {target === 'students'
                ? 'Students marked Absent, Late, or Half Day'
                : 'Staff marked Absent, Half Day, or On Leave'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {target === 'students' && (
              <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => onExceptionScopeChange('section')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    exceptionScope === 'section'
                      ? 'bg-white text-indigo-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Selected Section
                </button>
                <button
                  type="button"
                  onClick={() => onExceptionScopeChange('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    exceptionScope === 'all'
                      ? 'bg-white text-indigo-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Sections
                </button>
              </div>
            )}
            <ExportMenu getExportOptions={getDailyExceptionsExportOptions} />
          </div>
        </div>

        {isExceptionsLoading ? (
          <div className="py-10 text-center text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin inline mr-2 text-indigo-600" />
            Loading daily exceptions...
          </div>
        ) : target === 'students' ? (
          studentExceptions.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              No absent, late, or half-day students recorded for {selectedDate}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">Roll No</th>
                    <th className="py-2.5 px-3">Student Name</th>
                    {exceptionScope === 'all' && <th className="py-2.5 px-3">Class / Section</th>}
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Remark</th>
                    <th className="py-2.5 px-3 text-right">Marked At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentExceptions.map((row) => (
                    <tr key={`${row.studentId}-${row.sectionId || ''}`} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono text-slate-500">{row.rollNo || '—'}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800">{row.name}</td>
                      {exceptionScope === 'all' && (
                        <td className="py-2.5 px-3 text-slate-600">
                          {row.className && row.sectionName
                            ? `${row.className} — ${row.sectionName}`
                            : '—'}
                        </td>
                      )}
                      <td className="py-2.5 px-3">
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${getStatusBadgeClasses(row.status)}`}
                        >
                          {row.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{row.remark || '—'}</td>
                      <td className="py-2.5 px-3 text-right text-slate-400">
                        {formatMarkedTimestamp(row.markedAt) || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : staffExceptions.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            No absent, half-day, or on-leave staff recorded for {selectedDate}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3">Emp Code</th>
                  <th className="py-2.5 px-3">Staff Name</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Check-In</th>
                  <th className="py-2.5 px-3">Remark</th>
                  <th className="py-2.5 px-3 text-right">Marked At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffExceptions.map((row) => (
                  <tr key={row.staffId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono text-slate-500">{row.empCode}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{row.name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{row.department}</td>
                    <td className="py-2.5 px-3">
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${getStatusBadgeClasses(row.status)}`}
                      >
                        {row.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{row.checkIn || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-600">{row.remark || '—'}</td>
                    <td className="py-2.5 px-3 text-right text-slate-400">
                      {formatMarkedTimestamp(row.markedAt) || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Section B: Chronic Low-Attendance Watchlist (Students) */}
      {target === 'students' && (
        <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-800">
                  Chronic Low-Attendance Watchlist
                </h3>
                <p className="text-xs text-slate-500">
                  {watchlistData?.totalAtRisk ?? 0} student(s) below {threshold}% attendance
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canMarkStudents && (
                <Button
                  type="button"
                  size="sm"
                  disabled={validSelectedIds.length === 0 || isNotifying}
                  onClick={() => openNotifyModal(validSelectedIds)}
                  className="h-9 rounded-xl text-xs bg-rose-600 hover:bg-rose-700 text-white gap-1.5"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  Send Alert Notification ({validSelectedIds.length})
                </Button>
              )}
              <ExportMenu getExportOptions={getWatchlistExportOptions} />
            </div>
          </div>

          {/* Watchlist Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">Threshold</label>
              <Select
                value={String(threshold)}
                onValueChange={(v) => onThresholdChange(Number(v))}
              >
                <SelectTrigger className="h-9 rounded-xl text-xs border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="65">Below 65%</SelectItem>
                  <SelectItem value="75">Below 75% (Default)</SelectItem>
                  <SelectItem value="80">Below 80%</SelectItem>
                  <SelectItem value="85">Below 85%</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">Class</label>
              <Select
                value={watchlistClassId}
                onValueChange={(v) => {
                  onWatchlistClassIdChange(v);
                  onWatchlistSectionIdChange('all');
                }}
              >
                <SelectTrigger className="h-9 rounded-xl text-xs border-slate-200">
                  <SelectValue placeholder="All Classes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Classes</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name || c.grade}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">Section</label>
              <Select
                value={watchlistSectionId}
                disabled={watchlistClassId === 'all'}
                onValueChange={onWatchlistSectionIdChange}
              >
                <SelectTrigger className="h-9 rounded-xl text-xs border-slate-200">
                  <SelectValue placeholder="All Sections" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sections</SelectItem>
                  {(activeWatchlistClass?.sections || []).map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      Section {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">
                Month (Leave empty for Cumulative)
              </label>
              <div className="flex items-center gap-1.5">
                <Input
                  type="month"
                  value={watchlistMonth}
                  onChange={(e) => onWatchlistMonthChange(e.target.value)}
                  className="h-9 rounded-xl text-xs border-slate-200"
                />
                {watchlistMonth && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => onWatchlistMonthChange('')}
                    className="h-9 px-2 text-[11px] text-slate-500"
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </div>

          {isWatchlistLoading ? (
            <div className="py-12 text-center text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin inline mr-2 text-indigo-600" />
              Evaluating student attendance rates...
            </div>
          ) : watchlistItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              No students fall below {threshold}% for the selected filters.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      {canMarkStudents && (
                        <th className="py-2.5 px-3 w-10">
                          <Checkbox
                            checked={allOnPageSelected}
                            onCheckedChange={(v) => toggleSelectAll(Boolean(v))}
                            aria-label="Select all at-risk students"
                          />
                        </th>
                      )}
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Class - Section</th>
                      <th className="py-2.5 px-3 text-right">Present / Marked</th>
                      <th className="py-2.5 px-3 text-right">Absent</th>
                      <th className="py-2.5 px-3 text-right">Rate</th>
                      <th className="py-2.5 px-3">Guardian Phone</th>
                      {canMarkStudents && <th className="py-2.5 px-3 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {watchlistItems.map((item) => {
                      const isSelected = validSelectedIds.includes(item.studentId);
                      return (
                        <tr key={item.studentId} className="hover:bg-slate-50/70">
                          {canMarkStudents && (
                            <td className="py-2.5 px-3">
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={(v) => toggleSelectRow(item.studentId, Boolean(v))}
                                aria-label={`Select ${item.name}`}
                              />
                            </td>
                          )}
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-800">{item.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {item.rollNo ? `Roll ${item.rollNo}` : '—'}
                              {item.admissionNo ? ` • ${item.admissionNo}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {item.className}
                            {item.sectionName ? ` — ${item.sectionName}` : ''}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium text-slate-700">
                            {item.presentDays} / {item.totalMarked}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-rose-600">
                            {item.absentDays}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <Badge
                              variant="outline"
                              className="bg-rose-50 text-rose-700 border-rose-300 text-[10px] font-bold"
                            >
                              {item.percent}%
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {item.guardianPhone ? (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="h-3 w-3 text-slate-400" />
                                {item.guardianPhone}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          {canMarkStudents && (
                            <td className="py-2.5 px-3 text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isNotifying}
                                onClick={() => openNotifyModal([item.studentId])}
                                className="h-7 px-2.5 rounded-lg text-[11px] border-rose-200 text-rose-700 hover:bg-rose-50"
                              >
                                Send Alert
                              </Button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {(watchlistData?.totalPages ?? 1) > 1 && (
                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <span>
                    Page {watchlistPage} of {watchlistData?.totalPages ?? 1} ({watchlistData?.totalAtRisk ?? 0} total)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={watchlistPage <= 1}
                      onClick={() => onWatchlistPageChange(watchlistPage - 1)}
                      className="h-8 px-2.5 rounded-lg text-xs"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> Prev
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={watchlistPage >= (watchlistData?.totalPages ?? 1)}
                      onClick={() => onWatchlistPageChange(watchlistPage + 1)}
                      className="h-8 px-2.5 rounded-lg text-xs"
                    >
                      Next <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      )}

      {/* Low-Attendance Notify Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Send Low-Attendance Alert</DialogTitle>
            <DialogDescription>
              Dispatch an in-app advisory for {modalStudentIds.length} student(s) currently below the{' '}
              <strong>{threshold}%</strong> attendance threshold.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">
                Custom Advisory Note (Optional)
              </label>
              <Textarea
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value.slice(0, 500))}
                placeholder="e.g., Please meet the class teacher during Friday PTM to review attendance..."
                rows={3}
                className="text-xs"
              />
              <p className="text-[11px] text-slate-400 text-right">{customMessage.length}/500</p>
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-3">
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span className="font-medium text-slate-700">Notify Linked Parents</span>
                <Switch checked={notifyParents} onCheckedChange={setNotifyParents} />
              </label>
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span className="font-medium text-slate-700">Notify Section Class Teacher</span>
                <Switch checked={notifyClassTeacher} onCheckedChange={setNotifyClassTeacher} />
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
              disabled={isNotifying}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmSend}
              disabled={isNotifying || (!notifyParents && !notifyClassTeacher)}
              className="bg-rose-600 hover:bg-rose-700 text-white gap-1.5"
            >
              {isNotifying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BellRing className="h-3.5 w-3.5" />}
              Send Notification
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
