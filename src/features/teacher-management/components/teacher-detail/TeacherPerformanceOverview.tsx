import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Users, CheckCircle, Target, School, Calendar, BookOpen, Clock } from "lucide-react";
import { Teacher } from '../../constants';

export interface AttendanceSummaryDTO {
  present: number;
  absent: number;
  leave: number;
  percent: number;
}

export interface LeaveBalanceItemDTO {
  type: string;
  total: number;
  used: number;
}

interface TeacherPerformanceOverviewProps {
  teacher: Teacher;
  attendanceSummary?: AttendanceSummaryDTO | null;
  leaveBalance?: LeaveBalanceItemDTO[];
  weeklyPeriodsCount?: number;
}

export function TeacherPerformanceOverview({
  teacher,
  attendanceSummary,
  leaveBalance = [],
  weeklyPeriodsCount = 0,
}: TeacherPerformanceOverviewProps) {
  const classesCount = Array.isArray(teacher?.classes) ? teacher.classes.length : 0;
  const subjectsCount = Array.isArray(teacher?.subjects) ? teacher.subjects.length : 0;
  const presentDays = attendanceSummary?.present ?? 0;
  const absentDays = attendanceSummary?.absent ?? 0;
  const leaveDays = attendanceSummary?.leave ?? 0;
  const totalAttendanceMarked = presentDays + absentDays + leaveDays;
  const attendanceLabel =
    totalAttendanceMarked > 0
      ? `${attendanceSummary?.percent ?? Math.round((presentDays / totalAttendanceMarked) * 100)}%`
      : '—';

  const totalLeaveQuota = leaveBalance.reduce((s, item) => s + Number(item.total || 0), 0);
  const totalLeaveUsed = leaveBalance.reduce((s, item) => s + Number(item.used || 0), 0);
  const remainingLeave = Math.max(0, totalLeaveQuota - totalLeaveUsed);

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
      <Card className="relative overflow-hidden border-0 shadow-colored-emerald hover-lift">
        <div className="absolute inset-0 gradient-emerald opacity-5"></div>
        <CardContent className="p-6 relative">
          <div className="flex items-center justify-between mb-3">
            <div className="h-12 w-12 rounded-2xl gradient-emerald flex items-center justify-center shadow-colored-emerald">
              <Clock className="h-6 w-6 text-white" />
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-emerald-900">{weeklyPeriodsCount}</p>
              <p className="text-sm text-emerald-700">Periods / Week</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <School className="h-4 w-4 text-emerald-500" />
            <span className="text-sm text-emerald-600">{classesCount} Classes Assigned</span>
          </div>
        </CardContent>
      </Card>

      <Card className="relative overflow-hidden border-0 shadow-colored-indigo hover-lift">
        <div className="absolute inset-0 gradient-indigo opacity-5"></div>
        <CardContent className="p-6 relative">
          <div className="flex items-center justify-between mb-3">
            <div className="h-12 w-12 rounded-2xl gradient-indigo flex items-center justify-center shadow-colored-indigo">
              <CheckCircle className="h-6 w-6 text-white" />
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-indigo-900">{attendanceLabel}</p>
              <p className="text-sm text-indigo-700">Attendance Rate</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Users className="h-4 w-4 text-indigo-500" />
            <span className="text-sm text-indigo-600">{presentDays} Present • {absentDays} Absent</span>
          </div>
        </CardContent>
      </Card>

      <Card className="relative overflow-hidden border-0 shadow-colored-purple hover-lift">
        <div className="absolute inset-0 gradient-purple opacity-5"></div>
        <CardContent className="p-6 relative">
          <div className="flex items-center justify-between mb-3">
            <div className="h-12 w-12 rounded-2xl gradient-purple flex items-center justify-center shadow-colored-purple">
              <Calendar className="h-6 w-6 text-white" />
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-purple-900">
                {totalLeaveQuota > 0 ? `${remainingLeave}/${totalLeaveQuota}` : '—'}
              </p>
              <p className="text-sm text-purple-700">Leave Balance</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Calendar className="h-4 w-4 text-purple-500" />
            <span className="text-sm text-purple-600">{totalLeaveUsed} days utilized</span>
          </div>
        </CardContent>
      </Card>

      <Card className="relative overflow-hidden border-0 shadow-colored-amber hover-lift">
        <div className="absolute inset-0 gradient-amber opacity-5"></div>
        <CardContent className="p-6 relative">
          <div className="flex items-center justify-between mb-3">
            <div className="h-12 w-12 rounded-2xl gradient-amber flex items-center justify-center shadow-colored-amber">
              <BookOpen className="h-6 w-6 text-white" />
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-amber-900">{subjectsCount}</p>
              <p className="text-sm text-amber-700">
                {subjectsCount > 0 ? 'Teaching Subjects' : (teacher as any)?.designation || 'Non-Teaching Role'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Target className="h-4 w-4 text-amber-500" />
            <span className="text-sm text-amber-600">{teacher?.department || 'Academic'} Dept</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
export default TeacherPerformanceOverview;
