import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from '@/components/ui/Toast';
import useAppStore from '@/store';
import { usePermission } from '@/shared/hooks/usePermission';
import { useClassesQuery } from '@/api/queries/useAcademicQuery';
import { queryKeys } from '@/api/queryKeys';
import { CACHE_TTL } from '@/api/queryClient';
import attendanceService, {
  NotifyParentsMode,
} from '@/api/services/attendanceService';
import {
  useMarkStaffAttendanceMutation,
  useMarkStudentAttendanceMutation,
  useMyStaffAttendanceQuery,
  useNotifyLowAttendanceMutation,
  useStaffAttendanceQuery,
  useStaffMonthlyAttendanceQuery,
  useStaffSelfCheckInMutation,
  useStudentAttendanceQuery,
  useStudentAttendanceSummaryQuery,
  useStudentLowAttendanceQuery,
  useStudentMonthlyAttendanceQuery,
} from '@/api/queries/useAttendanceQueries';
import {
  ArrowRight,
  BarChart3,
  Calendar as CalendarIcon,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  Lock,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type {
  AttendanceTab,
  AttendanceTarget,
  StaffDailyRowState,
  StudentDailyExceptionRow,
  UiAttStatus,
} from '../types';
import {
  captureCurrentBrowserPosition,
  computeAttendanceStats,
  getTodayIsoDate,
  mapStaffRecordsToRows,
  mapStudentRecordsToRows,
  resolveAttendanceTab,
  resolveAttendanceTarget,
  uiStaffStatusToApi,
  uiStudentStatusToApi,
} from '../utils/attendanceHelpers';
import { AttendanceOverviewTab } from './AttendanceOverviewTab';
import { DailyRollCallTab } from './DailyRollCallTab';
import { MonthlyRegisterTab } from './MonthlyRegisterTab';
import { AlertsWatchlistTab } from './AlertsWatchlistTab';

interface StudentDraftState {
  scopeKey: string;
  edits: Record<string, { status?: UiAttStatus; remark?: string }>;
}

interface StaffDraftState {
  dateKey: string;
  edits: Record<
    string,
    Partial<Pick<StaffDailyRowState, 'status' | 'checkIn' | 'checkOut' | 'remark'>>
  >;
}

export function AttendanceView() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { can, canAny } = usePermission();
  const user = useAppStore((s) => s.user);

  const canViewStudents = canAny(['attendance.student.view', 'attendance.student.mark']);
  const canMarkStudents = can('attendance.student.mark');
  const canViewStaff = canAny(['attendance.staff.view', 'attendance.staff.mark']);
  const canMarkStaff = can('attendance.staff.mark');

  const todayIso = useMemo(() => getTodayIsoDate(), []);

  // Derive URL deep-link parameters cleanly
  const attendanceTarget: AttendanceTarget = resolveAttendanceTarget(
    canViewStudents,
    canViewStaff,
    searchParams.get('target'),
  );
  const activeTab: AttendanceTab = resolveAttendanceTab(searchParams.get('tab'));

  const urlDate = searchParams.get('date');
  const selectedDate =
    urlDate && /^\d{4}-\d{2}-\d{2}$/.test(urlDate) ? urlDate : todayIso;

  const urlMonth = searchParams.get('month');
  const selectedMonth =
    urlMonth && /^\d{4}-\d{2}$/.test(urlMonth) ? urlMonth : selectedDate.slice(0, 7);

  const rawClassId = searchParams.get('classId') || '';
  const rawSectionId = searchParams.get('sectionId') || '';

  const updateUrlParams = useCallback(
    (patch: Record<string, string | null | undefined>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch)) {
            if (v === null || v === undefined || v === '') {
              next.delete(k);
            } else {
              next.set(k, v);
            }
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  // Local UI state
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [notifyParentsMode, setNotifyParentsMode] =
    useState<NotifyParentsMode>('EXCEPTIONS');
  const [notifyTeachers, setNotifyTeachers] = useState<boolean>(true);
  const [notifyStaff, setNotifyStaff] = useState<boolean>(true);

  const [exceptionScope, setExceptionScope] = useState<'section' | 'all'>('section');
  const [watchlistThreshold, setWatchlistThreshold] = useState<number>(75);
  const [watchlistClassId, setWatchlistClassId] = useState<string>('all');
  const [watchlistSectionId, setWatchlistSectionId] = useState<string>('all');
  const [watchlistMonth, setWatchlistMonth] = useState<string>('');
  const [watchlistPage, setWatchlistPage] = useState<number>(1);
  const [isPunching, setIsPunching] = useState<boolean>(false);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Classes reference data (never fetched if user lacks student attendance view/mark perms)
  const { classes } = useClassesQuery({
    enabled: canViewStudents && attendanceTarget === 'students',
  });

  const selectedClassId = useMemo(() => {
    if (rawClassId && classes.some((c) => c.id === rawClassId)) {
      return rawClassId;
    }
    return classes[0]?.id || '';
  }, [classes, rawClassId]);

  const activeClassObj = useMemo(
    () => classes.find((c) => c.id === selectedClassId),
    [classes, selectedClassId],
  );

  const selectedSectionId = useMemo(() => {
    const secs = activeClassObj?.sections || [];
    if (secs.length === 0) return '';
    return secs.some((s: any) => s.id === rawSectionId) ? rawSectionId : secs[0].id;
  }, [activeClassObj, rawSectionId]);

  const activeSectionObj = useMemo(
    () => (activeClassObj?.sections || []).find((s: any) => s.id === selectedSectionId),
    [activeClassObj, selectedSectionId],
  );

  const activeClassLabel = useMemo(() => {
    if (!activeClassObj) return '';
    const cName = activeClassObj.name || activeClassObj.grade || '';
    const sName = activeSectionObj?.name || '';
    return sName ? `${cName} — ${sName}` : cName;
  }, [activeClassObj, activeSectionObj]);

  // Queries — strictly gated by RBAC + active target + active tab
  const studentSummaryQuery = useStudentAttendanceSummaryQuery(selectedDate, {
    enabled:
      canViewStudents &&
      attendanceTarget === 'students' &&
      (activeTab === 'dashboard' || activeTab === 'attendance' || activeTab === 'alerts'),
  });

  const studentSheetQuery = useStudentAttendanceQuery(
    {
      classId: selectedClassId,
      sectionId: selectedSectionId,
      date: selectedDate,
    },
    {
      enabled:
        canViewStudents &&
        attendanceTarget === 'students' &&
        (activeTab === 'dashboard' || activeTab === 'attendance' || activeTab === 'alerts'),
    },
  );

  const studentMonthlyQuery = useStudentMonthlyAttendanceQuery(
    {
      classId: selectedClassId,
      sectionId: selectedSectionId,
      month: selectedMonth,
    },
    {
      enabled:
        canViewStudents &&
        attendanceTarget === 'students' &&
        activeTab === 'monthly',
    },
  );

  const lowAttendanceQuery = useStudentLowAttendanceQuery(
    {
      threshold: activeTab === 'dashboard' ? 75 : watchlistThreshold,
      classId: activeTab === 'alerts' && watchlistClassId !== 'all' ? watchlistClassId : undefined,
      sectionId:
        activeTab === 'alerts' && watchlistClassId !== 'all' && watchlistSectionId !== 'all'
          ? watchlistSectionId
          : undefined,
      month: activeTab === 'alerts' && watchlistMonth ? watchlistMonth : undefined,
      page: activeTab === 'alerts' ? watchlistPage : 1,
      pageSize: activeTab === 'alerts' ? 50 : 1,
    },
    {
      enabled:
        canViewStudents &&
        attendanceTarget === 'students' &&
        (activeTab === 'dashboard' || activeTab === 'alerts'),
    },
  );

  const staffSheetQuery = useStaffAttendanceQuery(selectedDate, {
    enabled:
      canViewStaff &&
      attendanceTarget === 'staff' &&
      (activeTab === 'dashboard' || activeTab === 'attendance' || activeTab === 'alerts'),
  });

  const staffMonthlyQuery = useStaffMonthlyAttendanceQuery(selectedMonth, {
    enabled:
      canViewStaff &&
      attendanceTarget === 'staff' &&
      activeTab === 'monthly',
  });

  const myStaffQuery = useMyStaffAttendanceQuery(selectedMonth, {
    enabled:
      canViewStaff &&
      attendanceTarget === 'staff' &&
      (activeTab === 'dashboard' || activeTab === 'attendance'),
  });

  // All-sections daily exceptions query (Tab 4 Students when scope === 'all')
  const markedSummarySections = useMemo(
    () => (studentSummaryQuery.data?.classes || []).filter((c) => c.isMarked),
    [studentSummaryQuery.data],
  );

  const allSectionExceptionsQuery = useQuery({
    queryKey: queryKeys.attendance.list({
      kind: 'allSectionExceptions',
      date: selectedDate,
      sectionKeys: markedSummarySections.map((s) => `${s.classId}:${s.sectionId}`),
    }),
    staleTime: CACHE_TTL.VOLATILE_DATA,
    enabled:
      canViewStudents &&
      attendanceTarget === 'students' &&
      activeTab === 'alerts' &&
      exceptionScope === 'all' &&
      markedSummarySections.length > 0,
    queryFn: async ({ signal }): Promise<StudentDailyExceptionRow[]> => {
      const sheets = await Promise.all(
        markedSummarySections.map(async (sec) => {
          const sheet = await attendanceService.getStudentAttendance(
            { classId: sec.classId, sectionId: sec.sectionId, date: selectedDate },
            signal,
          );
          return { sec, sheet };
        }),
      );
      const out: StudentDailyExceptionRow[] = [];
      for (const { sec, sheet } of sheets) {
        if (!sheet.isMarked) continue;
        for (const r of sheet.records) {
          if (r.status === 'ABSENT' || r.status === 'LATE' || r.status === 'HALF_DAY') {
            out.push({
              id: r.studentId,
              studentId: r.studentId,
              rollNo: r.rollNo,
              name: r.name,
              classId: sec.classId,
              sectionId: sec.sectionId,
              className: sec.className,
              sectionName: sec.sectionName,
              status:
                r.status === 'ABSENT'
                  ? 'Absent'
                  : r.status === 'LATE'
                    ? 'Late'
                    : 'Half Day',
              remark: r.remark || '',
              markedAt: r.markedAt,
            });
          }
        }
      }
      return out;
    },
  });

  // Draft overlays (no useEffect setState needed!)
  const studentScopeKey = `${selectedClassId}:${selectedSectionId}:${selectedDate}`;
  const [studentDraft, setStudentDraft] = useState<StudentDraftState>({
    scopeKey: '',
    edits: {},
  });

  const [staffDraft, setStaffDraft] = useState<StaffDraftState>({
    dateKey: '',
    edits: {},
  });

  const baseStudentRows = useMemo(
    () =>
      mapStudentRecordsToRows(
        studentSheetQuery.data?.records || [],
        Boolean(studentSheetQuery.data?.isMarked),
      ),
    [studentSheetQuery.data],
  );

  const studentRows = useMemo(() => {
    const activeEdits =
      studentDraft.scopeKey === studentScopeKey ? studentDraft.edits : {};
    return baseStudentRows.map((row) => {
      const patch = activeEdits[row.studentId];
      if (!patch) return row;
      return {
        ...row,
        status: patch.status ?? row.status,
        remark: patch.remark ?? row.remark,
      };
    });
  }, [baseStudentRows, studentDraft, studentScopeKey]);

  const isStudentDirty =
    studentDraft.scopeKey === studentScopeKey &&
    Object.keys(studentDraft.edits).length > 0;

  const baseStaffRows = useMemo(
    () =>
      mapStaffRecordsToRows(
        staffSheetQuery.data?.records || [],
        Boolean(staffSheetQuery.data?.isMarked),
      ),
    [staffSheetQuery.data],
  );

  const staffRows = useMemo(() => {
    const activeEdits = staffDraft.dateKey === selectedDate ? staffDraft.edits : {};
    return baseStaffRows.map((row) => {
      const patch = activeEdits[row.staffId];
      if (!patch) return row;
      return {
        ...row,
        status: patch.status ?? row.status,
        checkIn: patch.checkIn ?? row.checkIn,
        checkOut: patch.checkOut ?? row.checkOut,
        remark: patch.remark ?? row.remark,
      };
    });
  }, [baseStaffRows, staffDraft, selectedDate]);

  const isStaffDirty =
    staffDraft.dateKey === selectedDate && Object.keys(staffDraft.edits).length > 0;

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const r of baseStaffRows) {
      if (r.department) set.add(r.department);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [baseStaffRows]);

  const stats = useMemo(
    () =>
      computeAttendanceStats(
        attendanceTarget,
        attendanceTarget === 'students' ? studentRows : staffRows,
      ),
    [attendanceTarget, studentRows, staffRows],
  );

  const activeSectionSummary = useMemo(
    () =>
      (studentSummaryQuery.data?.classes || []).find(
        (c) => c.classId === selectedClassId && c.sectionId === selectedSectionId,
      ),
    [studentSummaryQuery.data, selectedClassId, selectedSectionId],
  );

  // Daily exceptions for Tab 4
  const selectedSectionStudentExceptions = useMemo<StudentDailyExceptionRow[]>(
    () =>
      studentRows
        .filter((r) => r.status === 'Absent' || r.status === 'Late' || r.status === 'Half Day')
        .map((r) => ({
          id: r.studentId,
          studentId: r.studentId,
          rollNo: r.rollNo,
          name: r.name,
          classId: selectedClassId,
          sectionId: selectedSectionId,
          className: activeClassObj?.name || activeClassObj?.grade || '',
          sectionName: activeSectionObj?.name || '',
          status: r.status,
          remark: r.remark,
          markedAt: r.markedAt,
        })),
    [studentRows, selectedClassId, selectedSectionId, activeClassObj, activeSectionObj],
  );

  const studentExceptions =
    exceptionScope === 'all'
      ? allSectionExceptionsQuery.data || []
      : selectedSectionStudentExceptions;

  const staffExceptions = useMemo(
    () =>
      staffRows.filter(
        (r) => r.status === 'Absent' || r.status === 'Half Day' || r.status === 'Leave',
      ),
    [staffRows],
  );

  const alertsBadgeCount =
    attendanceTarget === 'students'
      ? studentExceptions.length + (lowAttendanceQuery.data?.totalAtRisk ?? 0)
      : staffExceptions.length;

  // Mutations
  const markStudentMutation = useMarkStudentAttendanceMutation();
  const markStaffMutation = useMarkStaffAttendanceMutation();
  const selfCheckInMutation = useStaffSelfCheckInMutation();
  const notifyLowAttMutation = useNotifyLowAttendanceMutation();

  // Handlers
  const handleStudentStatusChange = useCallback(
    (studentId: string, status: UiAttStatus) => {
      if (!canMarkStudents) return;
      setStudentDraft((prev) => {
        const currentEdits = prev.scopeKey === studentScopeKey ? prev.edits : {};
        return {
          scopeKey: studentScopeKey,
          edits: {
            ...currentEdits,
            [studentId]: {
              ...(currentEdits[studentId] || {}),
              status,
            },
          },
        };
      });
    },
    [canMarkStudents, studentScopeKey],
  );

  const handleStudentRemarkChange = useCallback(
    (studentId: string, remark: string) => {
      if (!canMarkStudents) return;
      setStudentDraft((prev) => {
        const currentEdits = prev.scopeKey === studentScopeKey ? prev.edits : {};
        return {
          scopeKey: studentScopeKey,
          edits: {
            ...currentEdits,
            [studentId]: {
              ...(currentEdits[studentId] || {}),
              remark,
            },
          },
        };
      });
    },
    [canMarkStudents, studentScopeKey],
  );

  const handleStaffRowChange = useCallback(
    (
      staffId: string,
      patch: Partial<Pick<StaffDailyRowState, 'status' | 'checkIn' | 'checkOut' | 'remark'>>,
    ) => {
      if (!canMarkStaff) return;
      setStaffDraft((prev) => {
        const currentEdits = prev.dateKey === selectedDate ? prev.edits : {};
        return {
          dateKey: selectedDate,
          edits: {
            ...currentEdits,
            [staffId]: {
              ...(currentEdits[staffId] || {}),
              ...patch,
            },
          },
        };
      });
    },
    [canMarkStaff, selectedDate],
  );

  const handleMarkAll = useCallback(
    (status: 'Present' | 'Absent') => {
      if (attendanceTarget === 'students') {
        if (!canMarkStudents) return;
        setStudentDraft((prev) => {
          const nextEdits = { ...(prev.scopeKey === studentScopeKey ? prev.edits : {}) };
          for (const row of baseStudentRows) {
            nextEdits[row.studentId] = {
              ...(nextEdits[row.studentId] || {}),
              status,
            };
          }
          return { scopeKey: studentScopeKey, edits: nextEdits };
        });
      } else {
        if (!canMarkStaff) return;
        setStaffDraft((prev) => {
          const nextEdits = { ...(prev.dateKey === selectedDate ? prev.edits : {}) };
          for (const row of baseStaffRows) {
            if (selectedDepartment !== 'all' && row.department !== selectedDepartment) {
              continue;
            }
            nextEdits[row.staffId] = {
              ...(nextEdits[row.staffId] || {}),
              status,
            };
          }
          return { dateKey: selectedDate, edits: nextEdits };
        });
      }
    },
    [
      attendanceTarget,
      canMarkStudents,
      canMarkStaff,
      studentScopeKey,
      baseStudentRows,
      selectedDate,
      baseStaffRows,
      selectedDepartment,
    ],
  );

  const handleSaveAttendance = useCallback(
    async (convertUnmarkedToPresent: boolean) => {
      if (attendanceTarget === 'students') {
        if (!canMarkStudents) return;
        if (!selectedClassId || !selectedSectionId) {
          toast.error('Please select both Class and Section.');
          return;
        }
        const rowsToSave = convertUnmarkedToPresent
          ? studentRows
          : studentRows.filter((r) => r.status !== 'Not Marked');
        if (rowsToSave.length === 0) {
          toast.warning('Please mark at least one student before saving.');
          return;
        }
        try {
          const res = await markStudentMutation.mutateAsync({
            classId: selectedClassId,
            sectionId: selectedSectionId,
            date: selectedDate,
            notifyParentsMode,
            notifyParentsOfAbsent: notifyParentsMode !== 'NONE',
            notifyTeachers,
            records: rowsToSave.map((r) => ({
              studentId: r.studentId,
              status: uiStudentStatusToApi(
                r.status === 'Not Marked' ? 'Present' : r.status,
              ),
              remark: r.remark.trim() || null,
            })),
          });
          if (!isMountedRef.current) return;
          setStudentDraft({ scopeKey: '', edits: {} });
          toast.success(
            `Student attendance saved (${res.present} Present, ${res.absent} Absent, ${res.late} Late, ${res.halfDay} Half-Day). ${res.notified} parent(s) & ${res.teachersNotified} teacher(s) notified.`,
          );
        } catch (err: any) {
          if (isMountedRef.current) {
            toast.error(err?.message || 'Failed to save student attendance.');
          }
        }
        return;
      }

      if (!canMarkStaff) return;
      const staffToSave = convertUnmarkedToPresent
        ? staffRows
        : staffRows.filter((r) => r.status !== 'Not Marked');
      if (staffToSave.length === 0) {
        toast.warning('Please mark at least one staff member before saving.');
        return;
      }
      try {
        const res = await markStaffMutation.mutateAsync({
          date: selectedDate,
          notifyStaff,
          records: staffToSave.map((r) => ({
            staffId: r.staffId,
            status: uiStaffStatusToApi(
              r.status === 'Not Marked' ? 'Present' : r.status,
            ),
            checkIn: r.checkIn.trim() || null,
            checkOut: r.checkOut.trim() || null,
            remark: r.remark.trim() || null,
            ...(r.source ? { source: r.source } : {}),
          })),
        });
        if (!isMountedRef.current) return;
        setStaffDraft({ dateKey: '', edits: {} });
        toast.success(
          `Staff attendance saved (${res.present} Present, ${res.absent} Absent, ${res.leave} Leave/Half-Day). ${res.notified} staff notified.`,
        );
      } catch (err: any) {
        if (isMountedRef.current) {
          toast.error(err?.message || 'Failed to save staff attendance.');
        }
      }
    },
    [
      attendanceTarget,
      canMarkStudents,
      canMarkStaff,
      selectedClassId,
      selectedSectionId,
      selectedDate,
      notifyParentsMode,
      notifyTeachers,
      notifyStaff,
      studentRows,
      staffRows,
      markStudentMutation,
      markStaffMutation,
    ],
  );

  const handleSelfPunch = useCallback(
    async (action: 'CHECK_IN' | 'CHECK_OUT') => {
      if (!canMarkStaff) return;
      const geofence = myStaffQuery.data?.campusGeofence;
      const geofenceConfigured =
        geofence?.lat !== null &&
        geofence?.lat !== undefined &&
        geofence?.lng !== null &&
        geofence?.lng !== undefined;

      setIsPunching(true);
      try {
        let coords: { lat: number; lng: number } | undefined;
        if (geofenceConfigured) {
          coords = await captureCurrentBrowserPosition();
        }
        const res = await selfCheckInMutation.mutateAsync({
          action,
          ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
          mode: coords ? 'Web GPS' : 'WEB',
        });
        if (!isMountedRef.current) return;
        const punchTime = action === 'CHECK_IN' ? res.checkIn : res.checkOut;
        toast.success(
          `${action === 'CHECK_IN' ? 'Checked in' : 'Checked out'}${
            punchTime ? ` at ${punchTime}` : ''
          }${res.mode ? ` (${res.mode})` : ''}`,
        );
      } catch (err: any) {
        if (isMountedRef.current) {
          toast.error(err?.message || 'Self check-in/out failed.');
        }
      } finally {
        if (isMountedRef.current) {
          setIsPunching(false);
        }
      }
    },
    [canMarkStaff, myStaffQuery.data, selfCheckInMutation],
  );

  const handleSendLowAttendanceAlert = useCallback(
    async (payload: {
      studentIds: string[];
      threshold: number;
      customMessage?: string;
      notifyParents: boolean;
      notifyClassTeacher: boolean;
    }) => {
      try {
        const res = await notifyLowAttMutation.mutateAsync(payload);
        if (!isMountedRef.current) return;
        toast.success(
          `Alert dispatched for ${res.studentsCount} student(s): ${res.parentsNotified} parent(s) and ${res.teachersNotified} class teacher(s) notified.`,
        );
      } catch (err: any) {
        if (isMountedRef.current) {
          toast.error(err?.message || 'Failed to send low-attendance notifications.');
        }
      }
    },
    [notifyLowAttMutation],
  );

  const handleRefresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all });
  }, [queryClient]);

  if (!canViewStudents && !canViewStaff) {
    return (
      <Card className="border border-slate-200 shadow-sm rounded-2xl bg-white p-10 text-center space-y-3">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center">
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="text-base font-bold text-slate-800">Attendance Access Restricted</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Your role does not include student or staff attendance permissions. Contact your school administrator if you need access.
        </p>
      </Card>
    );
  }

  const isHoliday =
    attendanceTarget === 'students'
      ? Boolean(studentSheetQuery.data?.isHoliday ?? studentSummaryQuery.data?.isHoliday)
      : Boolean(staffSheetQuery.data?.isHoliday);

  const isDailyLoading =
    attendanceTarget === 'students'
      ? studentSheetQuery.isLoading || studentSummaryQuery.isLoading
      : staffSheetQuery.isLoading;

  const isMonthlyLoading =
    attendanceTarget === 'students'
      ? studentMonthlyQuery.isLoading
      : staffMonthlyQuery.isLoading;

  const schoolInfo = {
    name: String(user?.schoolName || 'School Administration'),
    slug: user?.schoolSlug ? String(user.schoolSlug) : undefined,
  };
  const generatedBy = String(user?.name || 'Administrator');

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header + Target Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Attendance Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Unified daily roll call, monthly registers &amp; chronic alerts for{' '}
            <span className="font-semibold text-slate-700">
              {attendanceTarget === 'students' ? 'Students' : 'Staff Members'}
            </span>
          </p>
        </div>

        {(canViewStudents || canViewStaff) && (
          <div className="bg-slate-100 p-1.5 rounded-2xl flex items-center gap-1.5 border border-slate-200/80 shadow-inner self-start md:self-auto">
            {canViewStudents && (
              <button
                type="button"
                onClick={() => updateUrlParams({ target: 'students' })}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                  attendanceTarget === 'students'
                    ? 'bg-white text-indigo-600 shadow-md'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="h-4 w-4" /> Students Attendance
              </button>
            )}
            {canViewStaff && (
              <button
                type="button"
                onClick={() => updateUrlParams({ target: 'staff' })}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                  attendanceTarget === 'staff'
                    ? 'bg-white text-emerald-600 shadow-md'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="h-4 w-4" /> Staff Attendance
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4-Tab Navigation */}
      <div className="border-b border-slate-200 overflow-x-auto">
        <nav className="-mb-px flex space-x-6 min-w-max">
          <button
            type="button"
            onClick={() => updateUrlParams({ tab: 'dashboard' })}
            className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'dashboard'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <BarChart3 className="h-4 w-4" /> Overview Dashboard
          </button>

          <button
            type="button"
            onClick={() => updateUrlParams({ tab: 'attendance' })}
            className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'attendance'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <ClipboardCheck className="h-4 w-4" /> Daily Roll Call
          </button>

          <button
            type="button"
            onClick={() => updateUrlParams({ tab: 'monthly' })}
            className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'monthly'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <CalendarDays className="h-4 w-4" /> Monthly Register
          </button>

          <button
            type="button"
            onClick={() => updateUrlParams({ tab: 'alerts' })}
            className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'alerts'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <ShieldAlert className="h-4 w-4" />
            Absentees &amp; Alerts ({alertsBadgeCount})
          </button>
        </nav>
      </div>

      {/* Shared Context Filters Bar (Overview, Daily Roll Call, Monthly Class/Section, Daily Exceptions Date) */}
      <Card className="border border-slate-200/80 shadow-sm bg-white rounded-2xl">
        <CardContent className="p-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          {activeTab !== 'monthly' ? (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                <CalendarIcon className="h-3.5 w-3.5 text-slate-400" /> Date
              </label>
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) =>
                  updateUrlParams({
                    date: e.target.value,
                    month: e.target.value ? e.target.value.slice(0, 7) : undefined,
                  })
                }
                className="rounded-xl border-slate-200 h-10 text-sm"
              />
            </div>
          ) : (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-slate-400" /> Active Month
              </label>
              <Input
                type="month"
                value={selectedMonth}
                onChange={(e) => updateUrlParams({ month: e.target.value })}
                className="rounded-xl border-slate-200 h-10 text-sm"
              />
            </div>
          )}

          {attendanceTarget === 'students' ? (
            <>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Class</label>
                <Select
                  value={selectedClassId}
                  onValueChange={(val) => {
                    const cls = classes.find((c) => c.id === val);
                    const firstSec = cls?.sections?.[0]?.id || '';
                    updateUrlParams({ classId: val, sectionId: firstSec });
                  }}
                >
                  <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name || c.grade}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Section</label>
                <Select
                  value={selectedSectionId}
                  onValueChange={(val) => updateUrlParams({ sectionId: val })}
                >
                  <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                    <SelectValue placeholder="Select section" />
                  </SelectTrigger>
                  <SelectContent>
                    {(activeClassObj?.sections || []).map((s: any) => (
                      <SelectItem key={s.id} value={s.id}>
                        Section {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : (
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-medium text-slate-600">Department Filter</label>
              <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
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
            </div>
          )}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleRefresh}
              className="rounded-xl h-10 gap-1.5 text-xs flex-1"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            {activeTab === 'dashboard' && (
              <Button
                type="button"
                onClick={() => updateUrlParams({ tab: 'attendance' })}
                className="rounded-xl h-10 gap-1.5 text-xs bg-indigo-600 hover:bg-indigo-700 text-white flex-1"
              >
                Mark Register <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Active Tab View */}
      {activeTab === 'dashboard' && (
        <AttendanceOverviewTab
          target={attendanceTarget}
          selectedDate={selectedDate}
          activeClassLabel={activeClassLabel}
          isHoliday={isHoliday}
          stats={stats}
          isLoading={isDailyLoading}
          summaryItems={studentSummaryQuery.data?.classes || []}
          lowAttendanceCount={lowAttendanceQuery.data?.totalAtRisk ?? 0}
          staffRows={staffRows}
          myStaffAttendance={myStaffQuery.data}
          canMarkStaff={canMarkStaff}
          isPunching={isPunching || selfCheckInMutation.isPending}
          onJumpToRollCall={(classId, sectionId) =>
            updateUrlParams({
              tab: 'attendance',
              ...(classId ? { classId } : {}),
              ...(sectionId ? { sectionId } : {}),
            })
          }
          onJumpToAlerts={() => updateUrlParams({ tab: 'alerts' })}
          onSelfPunch={(action) => void handleSelfPunch(action)}
        />
      )}

      {activeTab === 'attendance' && (
        <DailyRollCallTab
          target={attendanceTarget}
          selectedDate={selectedDate}
          activeClassLabel={activeClassLabel}
          selectedDepartment={selectedDepartment}
          departments={departments}
          onDepartmentChange={setSelectedDepartment}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          isHoliday={isHoliday}
          isSheetMarked={
            attendanceTarget === 'students'
              ? Boolean(studentSheetQuery.data?.isMarked)
              : Boolean(staffSheetQuery.data?.isMarked)
          }
          markedByName={
            attendanceTarget === 'students'
              ? activeSectionSummary?.markedByName
              : null
          }
          markedAt={
            attendanceTarget === 'students'
              ? activeSectionSummary?.markedAt
              : null
          }
          isDirty={attendanceTarget === 'students' ? isStudentDirty : isStaffDirty}
          isLoading={isDailyLoading}
          isSaving={
            markStudentMutation.isPending || markStaffMutation.isPending
          }
          canMarkStudents={canMarkStudents}
          canMarkStaff={canMarkStaff}
          studentRows={studentRows}
          staffRows={staffRows}
          notifyParentsMode={notifyParentsMode}
          onNotifyParentsModeChange={setNotifyParentsMode}
          notifyTeachers={notifyTeachers}
          onNotifyTeachersChange={setNotifyTeachers}
          notifyStaff={notifyStaff}
          onNotifyStaffChange={setNotifyStaff}
          myStaffAttendance={myStaffQuery.data}
          isPunching={isPunching || selfCheckInMutation.isPending}
          schoolInfo={schoolInfo}
          generatedBy={generatedBy}
          onBackToOverview={() => updateUrlParams({ tab: 'dashboard' })}
          onStudentStatusChange={handleStudentStatusChange}
          onStudentRemarkChange={handleStudentRemarkChange}
          onStaffRowChange={handleStaffRowChange}
          onMarkAll={handleMarkAll}
          onSaveAttendance={handleSaveAttendance}
          onSelfPunch={(action) => void handleSelfPunch(action)}
        />
      )}

      {activeTab === 'monthly' && (
        <MonthlyRegisterTab
          target={attendanceTarget}
          selectedMonth={selectedMonth}
          onMonthChange={(m) => updateUrlParams({ month: m })}
          activeClassLabel={activeClassLabel}
          selectedDepartment={selectedDepartment}
          departments={departments}
          onDepartmentChange={setSelectedDepartment}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          isLoading={isMonthlyLoading}
          studentMonthly={studentMonthlyQuery.data}
          staffMonthly={staffMonthlyQuery.data}
          schoolInfo={schoolInfo}
          generatedBy={generatedBy}
        />
      )}

      {activeTab === 'alerts' && (
        <AlertsWatchlistTab
          target={attendanceTarget}
          selectedDate={selectedDate}
          activeClassLabel={activeClassLabel}
          canMarkStudents={canMarkStudents}
          exceptionScope={exceptionScope}
          onExceptionScopeChange={setExceptionScope}
          isExceptionsLoading={
            attendanceTarget === 'students'
              ? exceptionScope === 'all'
                ? allSectionExceptionsQuery.isLoading
                : studentSheetQuery.isLoading
              : staffSheetQuery.isLoading
          }
          studentExceptions={studentExceptions}
          staffExceptions={staffExceptions}
          classes={classes}
          threshold={watchlistThreshold}
          onThresholdChange={(t) => {
            setWatchlistThreshold(t);
            setWatchlistPage(1);
          }}
          watchlistClassId={watchlistClassId}
          onWatchlistClassIdChange={(cid) => {
            setWatchlistClassId(cid);
            setWatchlistPage(1);
          }}
          watchlistSectionId={watchlistSectionId}
          onWatchlistSectionIdChange={(sid) => {
            setWatchlistSectionId(sid);
            setWatchlistPage(1);
          }}
          watchlistMonth={watchlistMonth}
          onWatchlistMonthChange={(m) => {
            setWatchlistMonth(m);
            setWatchlistPage(1);
          }}
          watchlistPage={watchlistPage}
          onWatchlistPageChange={setWatchlistPage}
          isWatchlistLoading={lowAttendanceQuery.isLoading}
          watchlistData={lowAttendanceQuery.data}
          isNotifying={notifyLowAttMutation.isPending}
          onSendLowAttendanceAlert={handleSendLowAttendanceAlert}
          schoolInfo={schoolInfo}
          generatedBy={generatedBy}
        />
      )}
    </div>
  );
}

export default AttendanceView;
