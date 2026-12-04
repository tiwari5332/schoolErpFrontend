import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  HelpCircle,
  TrendingUp,
  Calendar as CalendarIcon,
  Search,
  ArrowRight,
  ChevronLeft,
  Save,
  RefreshCw,
  GraduationCap,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import httpClient from '@/api/httpClient';
import { useClassesQuery } from '@/api/queries/useAcademicQuery';
import { toast } from '@/components/ui/Toast';

type UiAttStatus = 'Present' | 'Absent' | 'Late' | 'Half Day' | 'Leave' | 'Not Marked';

interface StudentAttendanceRecord {
  id: string;
  studentId: string;
  name: string;
  rollNo: string;
  status: UiAttStatus;
  remark?: string | null;
  markedAt?: string | null;
}

interface StaffAttendanceRecord {
  id: string;
  staffId: string;
  name: string;
  department: string;
  designation: string;
  empCode: string;
  status: UiAttStatus;
  checkIn?: string | null;
  checkOut?: string | null;
}

function apiStudentStatusToUi(status?: string, isMarked?: boolean): UiAttStatus {
  if (!isMarked && !status) return 'Not Marked';
  switch (String(status || '').toUpperCase()) {
    case 'PRESENT':
      return 'Present';
    case 'ABSENT':
      return 'Absent';
    case 'LATE':
      return 'Late';
    case 'HALF_DAY':
      return 'Half Day';
    default:
      return isMarked ? 'Present' : 'Not Marked';
  }
}

function uiStudentStatusToApi(status: UiAttStatus): 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' {
  switch (status) {
    case 'Absent':
      return 'ABSENT';
    case 'Late':
      return 'LATE';
    case 'Half Day':
    case 'Leave':
      return 'HALF_DAY';
    default:
      return 'PRESENT';
  }
}

function apiStaffStatusToUi(status?: string): UiAttStatus {
  switch (String(status || '').toUpperCase()) {
    case 'PRESENT':
      return 'Present';
    case 'ABSENT':
      return 'Absent';
    case 'HALF_DAY':
      return 'Half Day';
    case 'ON_LEAVE':
      return 'Leave';
    default:
      return 'Not Marked';
  }
}

function uiStaffStatusToApi(status: UiAttStatus): 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'ON_LEAVE' {
  switch (status) {
    case 'Absent':
      return 'ABSENT';
    case 'Half Day':
      return 'HALF_DAY';
    case 'Leave':
      return 'ON_LEAVE';
    default:
      return 'PRESENT';
  }
}

export function AttendanceView() {
  const [attendanceTarget, setAttendanceTarget] = useState<'students' | 'staff'>('students');
  const [activeTab, setActiveTab] = useState<'dashboard' | 'attendance' | 'late'>('dashboard');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [rawSelectedClassId, setSelectedClassId] = useState<string>('');
  const [rawSelectedSectionId, setSelectedSectionId] = useState<string>('');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const { classes } = useClassesQuery();

  const selectedClassId = rawSelectedClassId || classes[0]?.id || '';

  const activeClassObj = useMemo(
    () => classes.find((c) => c.id === selectedClassId),
    [classes, selectedClassId]
  );

  const selectedSectionId = useMemo(() => {
    const secs = activeClassObj?.sections || [];
    if (secs.length === 0) return '';
    return secs.some((s) => s.id === rawSelectedSectionId) ? rawSelectedSectionId : secs[0].id;
  }, [activeClassObj, rawSelectedSectionId]);

  const [studentRecords, setStudentRecords] = useState<StudentAttendanceRecord[]>([]);
  const [isStudentSheetMarked, setIsStudentSheetMarked] = useState(false);
  const [staffRecords, setStaffRecords] = useState<StaffAttendanceRecord[]>([]);
  const [summaryItems, setSummaryItems] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const loadStudentAttendance = useCallback(async (signal?: AbortSignal) => {
    if (!selectedClassId || !selectedSectionId || !selectedDate) return;
    try {
      setIsLoading(true);
      const res = await httpClient.get<any>('/api/attendance/students', {
        params: { classId: selectedClassId, sectionId: selectedSectionId, date: selectedDate },
        signal,
      });
      if (signal?.aborted) return;
      const data = res.data?.data || res.data;
      const marked = Boolean(data?.isMarked);
      setIsStudentSheetMarked(marked);
      const rows = Array.isArray(data?.records) ? data.records : [];
      setStudentRecords(
        rows.map((r: any) => ({
          id: r.studentId,
          studentId: r.studentId,
          name: r.name || 'Student',
          rollNo: r.rollNo || '',
          status: marked ? apiStudentStatusToUi(r.status, true) : 'Not Marked',
          remark: r.remark,
          markedAt: r.markedAt,
        }))
      );
    } catch {
      if (!signal?.aborted) setStudentRecords([]);
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, [selectedClassId, selectedSectionId, selectedDate]);

  const loadSummary = useCallback(async (signal?: AbortSignal) => {
    if (!selectedDate) return;
    try {
      const res = await httpClient.get<any>('/api/attendance/students/summary', {
        params: { date: selectedDate },
        signal,
      });
      if (signal?.aborted) return;
      const data = res.data?.data || res.data;
      setSummaryItems(Array.isArray(data?.items) ? data.items : []);
    } catch {
      if (!signal?.aborted) setSummaryItems([]);
    }
  }, [selectedDate]);

  const loadStaffAttendance = useCallback(async (signal?: AbortSignal) => {
    if (!selectedDate) return;
    try {
      setIsLoading(true);
      const res = await httpClient.get<any>('/api/attendance/staff', {
        params: { date: selectedDate },
        signal,
      });
      if (signal?.aborted) return;
      const data = res.data?.data || res.data;
      const rows = Array.isArray(data?.records) ? data.records : [];
      setStaffRecords(
        rows.map((r: any) => ({
          id: r.staffId,
          staffId: r.staffId,
          name: r.name || 'Staff',
          department: r.department || 'Academic',
          designation: r.designation || 'Faculty',
          empCode: r.employeeCode || r.staffId,
          status: r.status ? apiStaffStatusToUi(r.status) : 'Not Marked',
          checkIn: r.checkIn || null,
          checkOut: r.checkOut || null,
        }))
      );
    } catch {
      if (!signal?.aborted) setStaffRecords([]);
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    if (!selectedDate) return;
    const controller = new AbortController();
    Promise.all([
      httpClient.get<any>('/api/attendance/students/summary', { params: { date: selectedDate }, signal: controller.signal }).catch(() => null),
      selectedClassId && selectedSectionId
        ? httpClient.get<any>('/api/attendance/students', { params: { classId: selectedClassId, sectionId: selectedSectionId, date: selectedDate }, signal: controller.signal }).catch(() => null)
        : Promise.resolve(null),
      httpClient.get<any>('/api/attendance/staff', { params: { date: selectedDate }, signal: controller.signal }).catch(() => null),
    ]).then(([sumRes, stuRes, stfRes]) => {
      if (controller.signal.aborted) return;
      if (sumRes) {
        const sData = sumRes.data?.data || sumRes.data;
        setSummaryItems(Array.isArray(sData?.items) ? sData.items : []);
      }
      if (stuRes) {
        const data = stuRes.data?.data || stuRes.data;
        const marked = Boolean(data?.isMarked);
        setIsStudentSheetMarked(marked);
        const rows = Array.isArray(data?.records) ? data.records : [];
        setStudentRecords(
          rows.map((r: any) => ({
            id: r.studentId,
            studentId: r.studentId,
            name: r.name || 'Student',
            rollNo: r.rollNo || '',
            status: marked ? apiStudentStatusToUi(r.status, true) : 'Not Marked',
            remark: r.remark,
            markedAt: r.markedAt,
          }))
        );
      }
      if (stfRes) {
        const data = stfRes.data?.data || stfRes.data;
        const rows = Array.isArray(data?.records) ? data.records : [];
        setStaffRecords(
          rows.map((r: any) => ({
            id: r.staffId,
            staffId: r.staffId,
            name: r.name || 'Staff',
            department: r.department || 'Academic',
            designation: r.designation || 'Faculty',
            empCode: r.employeeCode || r.staffId,
            status: r.status ? apiStaffStatusToUi(r.status) : 'Not Marked',
            checkIn: r.checkIn || null,
            checkOut: r.checkOut || null,
          }))
        );
      }
    });
    return () => controller.abort();
  }, [selectedClassId, selectedSectionId, selectedDate]);

  const handleStudentStatusChange = (id: string, newStatus: UiAttStatus) => {
    setStudentRecords((prev) =>
      prev.map((st) => (st.id === id ? { ...st, status: newStatus } : st))
    );
  };

  const handleStaffStatusChange = (id: string, newStatus: UiAttStatus) => {
    setStaffRecords((prev) =>
      prev.map((st) => (st.id === id ? { ...st, status: newStatus } : st))
    );
  };

  const handleMarkAll = (status: 'Present' | 'Absent') => {
    if (attendanceTarget === 'students') {
      setStudentRecords((prev) => prev.map((st) => ({ ...st, status })));
    } else {
      setStaffRecords((prev) => prev.map((st) => ({ ...st, status })));
    }
  };

  const handleSaveAttendance = async () => {
    try {
      setIsSaving(true);
      if (attendanceTarget === 'students') {
        if (!selectedClassId || !selectedSectionId) {
          toast.error('Please select both Class and Section.');
          return;
        }
        await httpClient.post('/api/attendance/students', {
          classId: selectedClassId,
          sectionId: selectedSectionId,
          date: selectedDate,
          records: studentRecords.map((r) => ({
            studentId: r.studentId,
            status: uiStudentStatusToApi(r.status === 'Not Marked' ? 'Present' : r.status),
            remark: r.remark || null,
          })),
          notifyParentsOfAbsent: true,
        });
        toast.success('Student attendance saved to database!');
        await loadStudentAttendance();
        await loadSummary();
      } else {
        await httpClient.post('/api/attendance/staff', {
          date: selectedDate,
          records: staffRecords.map((r) => ({
            staffId: r.staffId,
            status: uiStaffStatusToApi(r.status === 'Not Marked' ? 'Present' : r.status),
            checkIn: r.checkIn || undefined,
            checkOut: r.checkOut || undefined,
          })),
        });
        toast.success('Staff attendance saved to database!');
        await loadStaffAttendance();
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save attendance.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelfCheckIn = async (action: 'CHECK_IN' | 'CHECK_OUT') => {
    try {
      const res = await httpClient.post<any>('/api/attendance/staff/check-in', { action });
      const data = res.data?.data || res.data;
      toast.success(`${action === 'CHECK_IN' ? 'Checked in' : 'Checked out'} at ${data?.time || ''}`);
      loadStaffAttendance();
    } catch (e: any) {
      toast.error(e?.message || 'Check-in action failed (requires linked staff profile).');
    }
  };

  const filteredStudents = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return studentRecords.filter(
      (rec) =>
        rec.name.toLowerCase().includes(q) ||
        rec.rollNo.toLowerCase().includes(q)
    );
  }, [studentRecords, searchTerm]);

  const departments = useMemo(
    () => Array.from(new Set(staffRecords.map((r) => r.department).filter(Boolean))),
    [staffRecords]
  );

  const filteredStaff = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return staffRecords.filter((rec) => {
      const matchDept = selectedDepartment === 'all' || rec.department === selectedDepartment;
      const matchSearch =
        rec.name.toLowerCase().includes(q) ||
        rec.empCode.toLowerCase().includes(q) ||
        rec.designation.toLowerCase().includes(q);
      return matchDept && matchSearch;
    });
  }, [staffRecords, selectedDepartment, searchTerm]);

  const stats = useMemo(() => {
    const records = attendanceTarget === 'students' ? studentRecords : staffRecords;
    const total = records.length;
    const present = records.filter((r) => r.status === 'Present').length;
    const absent = records.filter((r) => r.status === 'Absent').length;
    const leave = records.filter((r) => r.status === 'Leave' || r.status === 'Late' || r.status === 'Half Day').length;
    const notMarked = records.filter((r) => r.status === 'Not Marked').length;
    const rate = total > 0 ? Math.round(((present + leave) / total) * 100) : 0;

    return {
      total,
      present,
      absent,
      leave,
      notMarked,
      rate,
      presentPct: total > 0 ? ((present / total) * 100).toFixed(1) : '0.0',
      absentPct: total > 0 ? ((absent / total) * 100).toFixed(1) : '0.0',
      leavePct: total > 0 ? ((leave / total) * 100).toFixed(1) : '0.0',
      notMarkedPct: total > 0 ? ((notMarked / total) * 100).toFixed(1) : '0.0',
    };
  }, [attendanceTarget, studentRecords, staffRecords]);

  const pieData = [
    { name: 'Present', value: stats.present, color: '#3b82f6' },
    { name: 'Absent', value: stats.absent, color: '#ef4444' },
    { name: 'Late / Leave', value: stats.leave, color: '#38bdf8' },
    { name: 'Not Marked', value: stats.notMarked, color: '#f97316' },
  ];

  const lateOrAbsentRows = useMemo(() => {
    if (attendanceTarget === 'students') {
      return studentRecords.filter((r) => r.status === 'Late' || r.status === 'Absent');
    }
    return staffRecords.filter((r) => r.status === 'Absent' || r.status === 'Leave' || r.status === 'Half Day');
  }, [attendanceTarget, studentRecords, staffRecords]);

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Attendance Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Live daily roll call & staff check-in register for{' '}
            <span className="font-semibold text-slate-700">
              {attendanceTarget === 'students' ? 'Students' : 'Staff Members'}
            </span>
          </p>
        </div>

        <div className="bg-slate-100 p-1.5 rounded-2xl flex items-center gap-1.5 border border-slate-200/80 shadow-inner self-start md:self-auto">
          <button
            onClick={() => setAttendanceTarget('students')}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              attendanceTarget === 'students'
                ? 'bg-white text-indigo-600 shadow-md'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="h-4 w-4" /> Students Attendance
          </button>
          <button
            onClick={() => setAttendanceTarget('staff')}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              attendanceTarget === 'staff'
                ? 'bg-white text-emerald-600 shadow-md'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-4 w-4" /> Staff Attendance
          </button>
        </div>
      </div>

      <div className="border-b border-slate-200 flex items-center justify-between">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'dashboard'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Dashboard & Summary
          </button>
          <button
            onClick={() => setActiveTab('attendance')}
            className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'attendance'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {attendanceTarget === 'students' ? 'Mark Student Attendance' : 'Mark Staff Attendance'}
          </button>
          <button
            onClick={() => setActiveTab('late')}
            className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'late'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Absentees & Late ({lateOrAbsentRows.length})
          </button>
        </nav>

        {attendanceTarget === 'staff' && (
          <div className="flex items-center gap-2 pb-2">
            <Button size="sm" variant="outline" onClick={() => handleSelfCheckIn('CHECK_IN')} className="h-8 text-xs">
              Self Check-In
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleSelfCheckIn('CHECK_OUT')} className="h-8 text-xs">
              Self Check-Out
            </Button>
          </div>
        )}
      </div>

      {/* Filters Bar */}
      <Card className="border border-slate-200/80 shadow-sm bg-white rounded-2xl">
        <CardContent className="p-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
              <CalendarIcon className="h-3.5 w-3.5 text-slate-400" /> Date
            </label>
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl border-slate-200 h-10 text-sm"
            />
          </div>

          {attendanceTarget === 'students' ? (
            <>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Class</label>
                <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                  <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name || c.grade}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Section</label>
                <Select value={selectedSectionId} onValueChange={setSelectedSectionId}>
                  <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                    <SelectValue placeholder="Select section" />
                  </SelectTrigger>
                  <SelectContent>
                    {(activeClassObj?.sections || []).map((s) => (
                      <SelectItem key={s.id} value={s.id}>Section {s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : (
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-medium text-slate-600">Department</label>
              <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d} value={d}>{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => (attendanceTarget === 'students' ? loadStudentAttendance() : loadStaffAttendance())}
              className="rounded-xl h-10 gap-1.5 text-xs flex-1"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            {activeTab === 'dashboard' && (
              <Button
                onClick={() => setActiveTab('attendance')}
                className="rounded-xl h-10 gap-1.5 text-xs bg-indigo-600 hover:bg-indigo-700 text-white flex-1"
              >
                Mark Register <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white p-6">
              <h3 className="text-base font-semibold text-slate-800 mb-2">
                {attendanceTarget === 'students'
                  ? `${activeClassObj?.name || 'Class'} Breakdown (${selectedDate})`
                  : `Staff Breakdown (${selectedDate})`}
              </h3>
              <div className="h-[230px] w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={4} dataKey="value">
                      {pieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-5 mt-3 text-xs font-medium text-slate-600">
                <span><span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-600 mr-1.5" />{stats.presentPct}% Present</span>
                <span><span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500 mr-1.5" />{stats.absentPct}% Absent</span>
                <span><span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-400 mr-1.5" />{stats.leavePct}% Late/Leave</span>
                <span><span className="inline-block h-2.5 w-2.5 rounded-full bg-orange-500 mr-1.5" />{stats.notMarkedPct}% Unmarked</span>
              </div>
            </Card>

            <div className="grid grid-cols-2 gap-4">
              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white">
                <UserCheck className="h-5 w-5 text-emerald-600 mb-3" />
                <div className="text-xs text-slate-500">Present</div>
                <div className="text-2xl font-bold text-slate-800">{stats.present}</div>
              </Card>
              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white">
                <UserX className="h-5 w-5 text-rose-500 mb-3" />
                <div className="text-xs text-slate-500">Absent</div>
                <div className="text-2xl font-bold text-slate-800">{stats.absent}</div>
              </Card>
              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white">
                <Clock className="h-5 w-5 text-sky-500 mb-3" />
                <div className="text-xs text-slate-500">Late / Leave</div>
                <div className="text-2xl font-bold text-slate-800">{stats.leave}</div>
              </Card>
              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white">
                <HelpCircle className="h-5 w-5 text-amber-500 mb-3" />
                <div className="text-xs text-slate-500">Not Marked</div>
                <div className="text-2xl font-bold text-slate-800">{stats.notMarked}</div>
              </Card>
              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white">
                <Users className="h-5 w-5 text-indigo-600 mb-3" />
                <div className="text-xs text-slate-500">Total Roster</div>
                <div className="text-2xl font-bold text-slate-800">{stats.total}</div>
              </Card>
              <Card className="border-0 shadow-md rounded-2xl p-4 bg-gradient-to-br from-emerald-600 to-teal-500 text-white">
                <TrendingUp className="h-5 w-5 text-white mb-3" />
                <div className="text-xs text-emerald-100">Attendance Rate</div>
                <div className="text-2xl font-extrabold text-white">{stats.rate}%</div>
              </Card>
            </div>
          </div>

          {attendanceTarget === 'students' && summaryItems.length > 0 && (
            <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white p-5">
              <h3 className="text-sm font-bold text-slate-800 mb-3">School-Wide Section Completion ({selectedDate})</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {summaryItems.map((item) => (
                  <div
                    key={item.sectionId}
                    onClick={() => {
                      setSelectedClassId(item.classId);
                      setSelectedSectionId(item.sectionId);
                      setActiveTab('attendance');
                    }}
                    className="p-3 rounded-xl border border-slate-200 hover:border-indigo-300 cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-800">{item.className} — {item.sectionName}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.marked ? `${item.present} Present • ${item.absent} Absent` : `${item.totalStudents} students`}
                      </p>
                    </div>
                    <Badge className={item.marked ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]' : 'bg-amber-50 text-amber-700 border-amber-200 text-[10px]'}>
                      {item.marked ? 'Marked' : 'Pending'}
                    </Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setActiveTab('dashboard')}
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-indigo-600"
              >
                <ChevronLeft className="h-4 w-4" /> Back to Summary
              </button>
              {attendanceTarget === 'students' && (
                <Badge className={isStudentSheetMarked ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]' : 'bg-amber-50 text-amber-700 border-amber-200 text-[11px]'}>
                  {isStudentSheetMarked ? 'Submitted for Date' : 'Not Submitted Yet'}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-56">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search name or roll/code..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 rounded-xl h-9 text-xs"
                />
              </div>
              <Button onClick={() => handleMarkAll('Present')} size="sm" variant="outline" className="rounded-xl text-xs border-emerald-200 text-emerald-700">
                All Present
              </Button>
              <Button onClick={() => handleMarkAll('Absent')} size="sm" variant="outline" className="rounded-xl text-xs border-rose-200 text-rose-700">
                All Absent
              </Button>
              <Button onClick={handleSaveAttendance} disabled={isSaving || isLoading} size="sm" className="rounded-xl text-xs bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5">
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save Attendance
              </Button>
            </div>
          </div>

          <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white overflow-hidden">
            {isLoading ? (
              <div className="p-10 text-center text-xs text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading attendance register...
              </div>
            ) : attendanceTarget === 'students' ? (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-5">Roll No</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-center">Mark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center py-10 text-xs text-slate-400">
                        No active students found in this section.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5 text-xs font-mono text-slate-500">{st.rollNo || '—'}</td>
                        <td className="py-3 px-4 font-medium text-slate-800 text-xs">{st.name}</td>
                        <td className="py-3 px-4 text-xs">
                          <Badge variant="outline" className="text-[10px]">{st.status}</Badge>
                        </td>
                        <td className="py-3 px-5">
                          <div className="flex items-center justify-center gap-1.5">
                            {(['Present', 'Absent', 'Late', 'Half Day'] as UiAttStatus[]).map((opt) => (
                              <button
                                key={opt}
                                onClick={() => handleStudentStatusChange(st.id, opt)}
                                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                                  st.status === opt
                                    ? opt === 'Present'
                                      ? 'bg-emerald-600 text-white'
                                      : opt === 'Absent'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-amber-500 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-5">Code</th>
                    <th className="py-3 px-4">Staff Name</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Check-In</th>
                    <th className="py-3 px-5 text-center">Mark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStaff.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-10 text-xs text-slate-400">
                        No active staff found.
                      </td>
                    </tr>
                  ) : (
                    filteredStaff.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5 text-xs font-mono text-slate-500">{st.empCode}</td>
                        <td className="py-3 px-4 font-medium text-slate-800 text-xs">{st.name}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">{st.department}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">{st.checkIn || '—'}</td>
                        <td className="py-3 px-5">
                          <div className="flex items-center justify-center gap-1.5">
                            {(['Present', 'Absent', 'Half Day', 'Leave'] as UiAttStatus[]).map((opt) => (
                              <button
                                key={opt}
                                onClick={() => handleStaffStatusChange(st.id, opt)}
                                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                                  st.status === opt
                                    ? opt === 'Present'
                                      ? 'bg-emerald-600 text-white'
                                      : opt === 'Absent'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-sky-600 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'late' && (
        <Card className="border border-slate-200 shadow-sm rounded-2xl bg-white p-6">
          <h3 className="text-base font-bold text-slate-800 mb-3">
            Absentees & Late Arrivals ({selectedDate})
          </h3>
          {lateOrAbsentRows.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              No absent or late {attendanceTarget === 'students' ? 'students' : 'staff'} recorded for {selectedDate}.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600">
                <tr>
                  <th className="py-2.5 px-4">Name</th>
                  <th className="py-2.5 px-4">Identifier</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lateOrAbsentRows.map((row: any) => (
                  <tr key={row.id}>
                    <td className="py-2.5 px-4 font-semibold text-slate-800">{row.name}</td>
                    <td className="py-2.5 px-4 text-slate-500">{row.rollNo || row.empCode || '—'}</td>
                    <td className="py-2.5 px-4">
                      <Badge className="bg-rose-50 text-rose-700 border-rose-200 text-[10px]">{row.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </div>
  );
}
