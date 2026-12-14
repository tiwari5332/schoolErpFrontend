import React, { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  HelpCircle,
  TrendingUp,
  AlertTriangle,
  ArrowRight,
  MapPin,
  LogIn,
  LogOut,
  Loader2,
  ShieldAlert,
  CheckCircle2,
  Smartphone,
  Monitor,
  UserCog,
} from 'lucide-react';
import type {
  MyStaffAttendanceDTO,
  StudentSectionSummaryItemDTO,
} from '@/api/services/attendanceService';
import type {
  AttendanceStats,
  AttendanceTarget,
  StaffDailyRowState,
} from '../types';
import {
  computeStaffDepartmentBreakdown,
  computeStaffSourceBreakdown,
  formatMarkedTimestamp,
} from '../utils/attendanceHelpers';

interface AttendanceOverviewTabProps {
  target: AttendanceTarget;
  selectedDate: string;
  activeClassLabel: string;
  isHoliday: boolean;
  stats: AttendanceStats;
  isLoading: boolean;
  summaryItems: StudentSectionSummaryItemDTO[];
  lowAttendanceCount: number;
  staffRows: StaffDailyRowState[];
  myStaffAttendance?: MyStaffAttendanceDTO;
  canMarkStaff: boolean;
  isPunching: boolean;
  onJumpToRollCall: (classId?: string, sectionId?: string) => void;
  onJumpToAlerts: () => void;
  onSelfPunch: (action: 'CHECK_IN' | 'CHECK_OUT') => void;
}

export function AttendanceOverviewTab({
  target,
  selectedDate,
  activeClassLabel,
  isHoliday,
  stats,
  isLoading,
  summaryItems,
  lowAttendanceCount,
  staffRows,
  myStaffAttendance,
  canMarkStaff,
  isPunching,
  onJumpToRollCall,
  onJumpToAlerts,
  onSelfPunch,
}: AttendanceOverviewTabProps) {
  const [pendingOnly, setPendingOnly] = useState(false);

  const pieData = useMemo(() => {
    const items = [
      { name: 'Present', value: stats.present, color: '#10b981' },
      { name: 'Absent', value: stats.absent, color: '#ef4444' },
      {
        name: target === 'students' ? 'Late / Half-Day' : 'On Leave / Half-Day',
        value: stats.secondaryExceptionCount,
        color: '#0ea5e9',
      },
      { name: 'Not Marked', value: stats.notMarked, color: '#f59e0b' },
    ];
    return items.filter((d) => d.value > 0);
  }, [stats, target]);

  const pendingSectionsCount = useMemo(
    () => summaryItems.filter((item) => !item.isMarked).length,
    [summaryItems],
  );

  const visibleSummaryItems = useMemo(
    () => (pendingOnly ? summaryItems.filter((item) => !item.isMarked) : summaryItems),
    [summaryItems, pendingOnly],
  );

  const departmentBreakdown = useMemo(
    () => (target === 'staff' ? computeStaffDepartmentBreakdown(staffRows) : []),
    [target, staffRows],
  );

  const sourceBreakdown = useMemo(
    () => (target === 'staff' ? computeStaffSourceBreakdown(staffRows) : null),
    [target, staffRows],
  );

  const geofenceConfigured = Boolean(
    myStaffAttendance?.campusGeofence &&
      myStaffAttendance.campusGeofence.lat !== null &&
      myStaffAttendance.campusGeofence.lng !== null,
  );

  return (
    <div className="space-y-6">
      {isHoliday && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 flex items-center gap-3 text-amber-900">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
          <div className="text-xs leading-relaxed">
            <span className="font-bold">Holiday Scheduled ({selectedDate}):</span> The academic calendar marks this date as a holiday. Completion badges reflect any sessions or duties recorded.
          </div>
        </div>
      )}

      {/* Top Chart + 6 KPI Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white p-6">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-base font-semibold text-slate-800">
              {target === 'students'
                ? `${activeClassLabel || 'Section'} Breakdown (${selectedDate})`
                : `Staff Breakdown (${selectedDate})`}
            </h3>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />}
          </div>

          <div className="h-[230px] w-full flex items-center justify-center">
            {pieData.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center text-slate-400 px-4">
                <Users className="h-10 w-10 text-slate-300 mb-2" />
                <p className="text-xs font-medium text-slate-500">
                  No attendance records loaded for {selectedDate}.
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Open the Daily Roll Call tab to submit attendance.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={`${entry.name}-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-4 mt-3 text-xs font-medium text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
              {stats.presentPct}% Present
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500" />
              {stats.absentPct}% Absent
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-500" />
              {stats.secondaryPct}% {target === 'students' ? 'Late/Half' : 'Leave/Half'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" />
              {stats.notMarkedPct}% Unmarked
            </span>
          </div>
        </Card>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-4">
          <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white">
            <Users className="h-5 w-5 text-indigo-600 mb-2.5" />
            <div className="text-xs text-slate-500">Total Roster</div>
            <div className="text-2xl font-bold text-slate-800">{stats.total}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">{stats.markedTotal} marked</div>
          </Card>

          <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white">
            <UserCheck className="h-5 w-5 text-emerald-600 mb-2.5" />
            <div className="text-xs text-slate-500">Present</div>
            <div className="text-2xl font-bold text-slate-800">{stats.present}</div>
            <div className="text-[11px] text-emerald-600 font-medium mt-0.5">{stats.presentPct}% of roster</div>
          </Card>

          <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white">
            <UserX className="h-5 w-5 text-rose-500 mb-2.5" />
            <div className="text-xs text-slate-500">Absent</div>
            <div className="text-2xl font-bold text-slate-800">{stats.absent}</div>
            <div className="text-[11px] text-rose-500 font-medium mt-0.5">{stats.absentPct}% of roster</div>
          </Card>

          <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white">
            <Clock className="h-5 w-5 text-sky-500 mb-2.5" />
            <div className="text-xs text-slate-500">
              {target === 'students' ? 'Late / Half-Day' : 'On Leave / Half-Day'}
            </div>
            <div className="text-2xl font-bold text-slate-800">{stats.secondaryExceptionCount}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {target === 'students'
                ? `${stats.late} Late • ${stats.halfDay} Half`
                : `${stats.onLeave} Leave • ${stats.halfDay} Half`}
            </div>
          </Card>

          <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white">
            <HelpCircle className="h-5 w-5 text-amber-500 mb-2.5" />
            <div className="text-xs text-slate-500">Not Marked</div>
            <div className="text-2xl font-bold text-slate-800">{stats.notMarked}</div>
            <div className="text-[11px] text-amber-600 font-medium mt-0.5">{stats.notMarkedPct}% pending</div>
          </Card>

          <Card className="border-0 shadow-md rounded-2xl p-4 bg-gradient-to-br from-emerald-600 to-teal-500 text-white">
            <TrendingUp className="h-5 w-5 text-white mb-2.5" />
            <div className="text-xs text-emerald-100">Attendance Rate</div>
            <div className="text-2xl font-extrabold text-white">{stats.rate}%</div>
            <div className="text-[10px] text-emerald-100/90 mt-0.5">
              {target === 'students'
                ? '(P + L + 0.5×H) / Marked'
                : '(P + 0.5×HD) / Marked (excl. Leave)'}
            </div>
          </Card>
        </div>
      </div>

      {/* Students Mode: Chronic Watchlist Banner + Section Completion Grid */}
      {target === 'students' && (
        <>
          <Card className="border border-rose-200/80 bg-gradient-to-r from-rose-50/80 to-amber-50/70 shadow-sm rounded-2xl">
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    Chronic Low-Attendance Alert (&lt; 75% Threshold)
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {lowAttendanceCount > 0
                      ? `${lowAttendanceCount} active student(s) currently fall below 75% attendance across marked records.`
                      : 'All active students currently meet or exceed the 75% attendance threshold.'}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onJumpToAlerts}
                className="rounded-xl border-rose-300 bg-white text-rose-700 hover:bg-rose-50 text-xs font-semibold gap-1.5 shrink-0"
              >
                Open Alerts &amp; Watchlist <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardContent>
          </Card>

          <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  School-Wide Section Completion ({selectedDate})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {summaryItems.length - pendingSectionsCount} of {summaryItems.length} section(s) marked
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingOnly(false)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                    !pendingOnly
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  All Sections ({summaryItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPendingOnly(true)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                    pendingOnly
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Pending Only ({pendingSectionsCount})
                </button>
              </div>
            </div>

            {visibleSummaryItems.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                {pendingOnly
                  ? 'All sections have submitted attendance for this date!'
                  : 'No class sections configured yet.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {visibleSummaryItems.map((item) => {
                  const markedTotal = item.present + item.late + item.halfDay + item.absent;
                  const completionPct =
                    item.total > 0
                      ? Math.min(100, Math.round((markedTotal / item.total) * 100))
                      : item.isMarked
                        ? 100
                        : 0;
                  const markedTime = formatMarkedTimestamp(item.markedAt);

                  return (
                    <div
                      key={`${item.classId}-${item.sectionId}`}
                      className="p-3.5 rounded-xl border border-slate-200 hover:border-indigo-300 transition-all bg-white flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-800">
                            {item.className} — {item.sectionName}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {item.isMarked
                              ? `${item.percent}% attendance • ${markedTotal}/${item.total} marked`
                              : `${item.total} active student(s)`}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={
                            item.isMarked
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                              : 'bg-amber-50 text-amber-700 border-amber-200 text-[10px]'
                          }
                        >
                          {item.isMarked ? 'Marked' : 'Pending'}
                        </Badge>
                      </div>

                      <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            item.isMarked ? 'bg-emerald-500' : 'bg-amber-400'
                          }`}
                          style={{ width: `${item.isMarked ? Math.max(completionPct, 10) : 0}%` }}
                        />
                      </div>

                      {item.isMarked && (
                        <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                            P: {item.present}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700">
                            A: {item.absent}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700">
                            L: {item.late}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700">
                            H: {item.halfDay}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                        <span className="text-[10px] text-slate-400 truncate">
                          {item.isMarked
                            ? `${item.markedByName ? `By ${item.markedByName}` : 'Submitted'}${markedTime ? ` • ${markedTime}` : ''}`
                            : 'Awaiting roll call'}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant={item.isMarked ? 'ghost' : 'default'}
                          onClick={() => onJumpToRollCall(item.classId, item.sectionId)}
                          className={
                            item.isMarked
                              ? 'h-7 px-2 text-[11px] text-indigo-600 hover:text-indigo-700'
                              : 'h-7 px-2.5 text-[11px] bg-indigo-600 hover:bg-indigo-700 text-white'
                          }
                        >
                          {item.isMarked ? 'View / Edit' : 'Mark Now'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}

      {/* Staff Mode: Self Check-In Card + Source Split + Department Summary */}
      {target === 'staff' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Self Check-In / Out Card */}
          <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-800">My Daily Punch Status</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {myStaffAttendance?.today?.date || selectedDate}
                </p>
              </div>
              <Badge
                variant="outline"
                className={
                  geofenceConfigured
                    ? 'bg-sky-50 text-sky-700 border-sky-200 text-[10px] gap-1'
                    : 'bg-slate-50 text-slate-600 border-slate-200 text-[10px] gap-1'
                }
              >
                <MapPin className="h-3 w-3" />
                {geofenceConfigured
                  ? `${myStaffAttendance?.campusGeofence.name} (${myStaffAttendance?.campusGeofence.radiusMeters}m)`
                  : 'Web Punch'}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[11px] text-slate-500">Check-In</div>
                <div className="text-sm font-bold text-slate-800 mt-0.5">
                  {myStaffAttendance?.today?.punchInTime || '--:--'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[11px] text-slate-500">Check-Out</div>
                <div className="text-sm font-bold text-slate-800 mt-0.5">
                  {myStaffAttendance?.today?.punchOutTime || '--:--'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
                <div className="text-[11px] text-emerald-700">Month Present</div>
                <div className="text-sm font-bold text-emerald-800 mt-0.5">
                  {myStaffAttendance?.presentDays ?? 0} days
                </div>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100">
                <div className="text-[11px] text-indigo-700">Avg Hours</div>
                <div className="text-sm font-bold text-indigo-800 mt-0.5">
                  {myStaffAttendance?.avgHours || '--'}
                </div>
              </div>
            </div>

            {canMarkStaff && (
              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  disabled={isPunching}
                  onClick={() => onSelfPunch('CHECK_IN')}
                  className="flex-1 h-9 rounded-xl text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                >
                  {isPunching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
                  Check In
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPunching}
                  onClick={() => onSelfPunch('CHECK_OUT')}
                  className="flex-1 h-9 rounded-xl text-xs border-slate-200 text-slate-700 gap-1.5"
                >
                  {isPunching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
                  Check Out
                </Button>
              </div>
            )}

            {sourceBreakdown && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  Team Punch Source Split ({selectedDate})
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-sky-50 text-sky-800 flex items-center gap-1.5">
                    <Smartphone className="h-3.5 w-3.5 shrink-0" />
                    <div>
                      <div className="font-bold">{sourceBreakdown.mobileGps}</div>
                      <div className="text-[10px]">Mobile GPS</div>
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-indigo-50 text-indigo-800 flex items-center gap-1.5">
                    <UserCog className="h-3.5 w-3.5 shrink-0" />
                    <div>
                      <div className="font-bold">{sourceBreakdown.manual}</div>
                      <div className="text-[10px]">Manual</div>
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50 text-emerald-800 flex items-center gap-1.5">
                    <Monitor className="h-3.5 w-3.5 shrink-0" />
                    <div>
                      <div className="font-bold">{sourceBreakdown.web}</div>
                      <div className="text-[10px]">Web</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* Department Summary */}
          <Card className="lg:col-span-2 border border-slate-200/80 shadow-sm rounded-2xl bg-white p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Staff Attendance by Department ({selectedDate})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Real department distribution from staff roster &amp; punches
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => onJumpToRollCall()}
                className="h-8 rounded-xl text-xs bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
              >
                Open Staff Roll Call <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            {departmentBreakdown.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No staff records available for {selectedDate}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Department</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Total</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Present</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Absent</th>
                      <th className="py-2.5 px-3 text-right font-semibold">On Leave</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Half Day</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {departmentBreakdown.map((dept) => (
                      <tr key={dept.department} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{dept.department}</td>
                        <td className="py-2.5 px-3 text-right text-slate-600">{dept.total}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">
                          {dept.present}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-rose-600">
                          {dept.absent}
                        </td>
                        <td className="py-2.5 px-3 text-right text-indigo-700">{dept.onLeave}</td>
                        <td className="py-2.5 px-3 text-right text-sky-700">{dept.halfDay}</td>
                        <td className="py-2.5 px-3 text-right">
                          <Badge
                            variant="outline"
                            className={
                              dept.rate >= 90
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                                : dept.rate >= 75
                                  ? 'bg-amber-50 text-amber-700 border-amber-200 text-[10px]'
                                  : 'bg-rose-50 text-rose-700 border-rose-200 text-[10px]'
                            }
                          >
                            {dept.rate}%
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
