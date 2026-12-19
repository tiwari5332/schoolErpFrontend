import React, { useEffect, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Award, Sparkles, School, BarChart3 } from "lucide-react";

import { TeacherDetailHeader } from './teacher-detail/TeacherDetailHeader';
import {
  TeacherPerformanceOverview,
  AttendanceSummaryDTO,
  LeaveBalanceItemDTO,
} from './teacher-detail/TeacherPerformanceOverview';
import { TeacherClassesTab } from './teacher-detail/TeacherClassesTab';
import { TeacherPerformanceTab } from './teacher-detail/TeacherPerformanceTab';
import { TeacherScheduleTab } from './teacher-detail/TeacherScheduleTab';
import { TeacherAchievementsTab } from './teacher-detail/TeacherAchievementsTab';
import { TeacherActivitiesTab } from './teacher-detail/TeacherActivitiesTab';
import { Teacher } from '../constants';
import teacherService from '@/api/services/teacherService';
import { ScheduleApi } from '../../schedule-management/api/ScheduleApi';
import { usePermission } from '@/shared/hooks/usePermission';

interface TeacherDetailViewProps {
  teacher: Teacher;
  onClose: () => void;
}

export function TeacherDetailView({ teacher, onClose }: TeacherDetailViewProps) {
  const { canAny } = usePermission();
  const canViewSchedule = canAny(['timetable.view', 'academic.view']);
  const [hydratedDetail, setHydratedDetail] = useState<{ teacherId: string; staff: Teacher } | null>(null);
  const [attendanceSummary, setAttendanceSummary] = useState<AttendanceSummaryDTO | null>(null);
  const [leaveBalance, setLeaveBalance] = useState<LeaveBalanceItemDTO[]>([]);
  const [weeklyPeriodsCount, setWeeklyPeriodsCount] = useState<number>(0);

  const hydratedTeacher = hydratedDetail && hydratedDetail.teacherId === teacher?.id ? hydratedDetail.staff : teacher;
  const setHydratedTeacher = (staff: Teacher) => {
    if (teacher?.id) setHydratedDetail({ teacherId: teacher.id, staff });
  };

  useEffect(() => {
    if (!teacher?.id) return;

    let mounted = true;
    const teacherId = teacher.id;
    Promise.all([
      teacherService.getTeacherById(teacherId).catch(() => null),
      canViewSchedule ? ScheduleApi.getSessionsByTeacher(teacherId).catch(() => []) : Promise.resolve([]),
    ]).then(([detail, sessions]) => {
      if (!mounted) return;
      if (detail?.staff) {
        setHydratedDetail({ teacherId, staff: detail.staff });
        setAttendanceSummary(detail.attendanceSummary || null);
        setLeaveBalance(Array.isArray(detail.leaveBalance) ? detail.leaveBalance : []);
      }
      setWeeklyPeriodsCount(Array.isArray(sessions) ? sessions.length : 0);
    });

    return () => {
      mounted = false;
    };
  }, [teacher?.id, canViewSchedule]);

  return (
    <div className="space-y-6">
      <TeacherDetailHeader
        teacher={hydratedTeacher}
        onClose={onClose}
        onStatusUpdated={(upd) => setHydratedTeacher(upd)}
      />

      <TeacherPerformanceOverview
        teacher={hydratedTeacher}
        attendanceSummary={attendanceSummary}
        leaveBalance={leaveBalance}
        weeklyPeriodsCount={weeklyPeriodsCount}
      />

      <Tabs defaultValue="schedule" className="w-full">
        <TabsList className="grid w-full grid-cols-5 mb-6">
          <TabsTrigger value="classes" className="gap-2">
            <School className="h-4 w-4" />
            Classes
          </TabsTrigger>
          <TabsTrigger value="performance" className="gap-2">
            <BarChart3 className="h-4 w-4" />
            HR & Attendance
          </TabsTrigger>
          <TabsTrigger value="schedule" className="gap-2">
            <Calendar className="h-4 w-4" />
            Schedule
          </TabsTrigger>
          <TabsTrigger value="achievements" className="gap-2">
            <Award className="h-4 w-4" />
            Achievements
          </TabsTrigger>
          <TabsTrigger value="activities" className="gap-2">
            <Sparkles className="h-4 w-4" />
            Leaves & Notes
          </TabsTrigger>
        </TabsList>

        <TabsContent value="classes" className="space-y-6">
          <TeacherClassesTab teacher={hydratedTeacher} />
        </TabsContent>

        <TabsContent value="performance" className="space-y-6">
          <TeacherPerformanceTab
            teacher={hydratedTeacher}
            attendanceSummary={attendanceSummary}
            leaveBalance={leaveBalance}
          />
        </TabsContent>

        <TabsContent value="schedule" className="space-y-6">
          <TeacherScheduleTab teacher={hydratedTeacher} />
        </TabsContent>

        <TabsContent value="achievements" className="space-y-6">
          <TeacherAchievementsTab
            teacher={hydratedTeacher}
            onUpdated={(upd) => setHydratedTeacher(upd)}
          />
        </TabsContent>

        <TabsContent value="activities" className="space-y-6">
          <TeacherActivitiesTab
            teacher={hydratedTeacher}
            onUpdated={(upd) => setHydratedTeacher(upd)}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default TeacherDetailView;
