import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, CalendarX, MapPin, BookOpen, Calendar, Loader2 } from "lucide-react";
import { Teacher } from '../../constants';
import { ScheduleApi } from '../../../schedule-management/api/ScheduleApi';
import type { ScheduleSession, TimeSlot, Subject, ClassSection } from '../../../schedule-management/Constants';
import { usePermission } from '@/shared/hooks/usePermission';

const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

interface TeacherScheduleTabProps {
  teacher: Teacher;
}

export function TeacherScheduleTab({ teacher }: TeacherScheduleTabProps) {
  const { canAny } = usePermission();
  const canViewSchedule = canAny(['timetable.view', 'academic.view']);
  const [loadedTeacherId, setLoadedTeacherId] = useState('');
  const [sessions, setSessions] = useState<ScheduleSession[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<ClassSection[]>([]);

  const loading = Boolean(canViewSchedule && teacher?.id && loadedTeacherId !== teacher.id);

  useEffect(() => {
    if (!teacher?.id || !canViewSchedule) return;
    let mounted = true;
    Promise.all([
      ScheduleApi.getSessionsByTeacher(teacher.id).catch(() => []),
      ScheduleApi.getTimeSlots().catch(() => []),
      ScheduleApi.getSubjects().catch(() => []),
      ScheduleApi.getClasses().catch(() => []),
    ])
      .then(([sess, sl, sub, cls]) => {
        if (!mounted) return;
        setSessions(sess);
        setSlots(sl);
        setSubjects(sub);
        setClasses(cls);
      })
      .finally(() => {
        if (mounted) setLoadedTeacherId(teacher.id);
      });
    return () => {
      mounted = false;
    };
  }, [teacher?.id, canViewSchedule]);

  const slotMap = new Map(slots.map((s) => [s.id, s]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const classMap = new Map(classes.map((c) => [c.id, c]));

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const todaySessions = sessions
    .filter((s) => s.dayOfWeek.toLowerCase() === todayName.toLowerCase())
    .sort((a, b) => (slotMap.get(a.timeSlotId)?.periodNumber || 0) - (slotMap.get(b.timeSlotId)?.periodNumber || 0));

  const sortedTeachingSlots = [...slots].sort((a, b) => (a.periodNumber || 0) - (b.periodNumber || 0));

  const getClassLabel = (sectionId: string) => {
    const cls = classMap.get(sectionId);
    return cls ? `${cls.grade} - ${cls.section}` : sectionId;
  };

  if (!canViewSchedule) {
    return (
      <Card className="border-0 shadow-xl glass-card">
        <CardContent className="py-12 text-center text-xs text-slate-500">
          Viewing teaching schedules requires timetable or academic view permission.
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card className="border-0 shadow-xl glass-card">
        <CardContent className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-purple-600" />
          Loading teaching timetable...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Today's Schedule Summary */}
      <Card className="border-0 shadow-xl glass-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg font-semibold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              Today&apos;s Schedule ({todayName})
            </CardTitle>
            <CardDescription>
              Live class periods assigned to {teacher.name || (teacher as any).fullName}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-purple-50 text-purple-700 border-purple-200">
              {todaySessions.length} {todaySessions.length === 1 ? 'Class' : 'Classes'} Today
            </Badge>
            <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200">
              {sessions.length} Weekly Periods
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {todaySessions.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {todaySessions.map((session) => {
                const slot = slotMap.get(session.timeSlotId);
                const sub = subjectMap.get(session.subjectId);
                return (
                  <div
                    key={session.id}
                    className="p-4 rounded-xl border border-purple-100 bg-gradient-to-br from-purple-50/50 to-white shadow-sm space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="text-[11px] bg-white text-purple-700 border-purple-200 gap-1">
                        <Clock className="h-3 w-3" />
                        {slot ? `${slot.startTime} - ${slot.endTime}` : 'Period'}
                      </Badge>
                      <span className="text-[11px] text-slate-500 font-medium">{slot?.label || (slot ? `Period ${slot.periodNumber}` : '')}</span>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <BookOpen className="h-4 w-4 text-purple-600 shrink-0" />
                      <span className="font-semibold text-sm text-slate-900">
                        {sub?.name || session.subjectId}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span className="font-medium">{getClassLabel(session.classId)}</span>
                      <span className="flex items-center gap-1 text-slate-500">
                        <MapPin className="h-3 w-3" />
                        {session.room || 'Classroom'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-2">
              <div className="h-11 w-11 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center border border-purple-100">
                <CalendarX className="h-5 w-5" />
              </div>
              <h4 className="text-sm font-semibold text-slate-700">No Classes Scheduled for {todayName}</h4>
              <p className="text-xs text-slate-500 max-w-sm">
                {sessions.length > 0
                  ? `${sessions.length} weekly periods are scheduled across other days below.`
                  : 'Assign periods for this faculty member in Schedule Management to populate their timetable.'}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Full Weekly Timetable Grid */}
      {sessions.length > 0 && (
        <Card className="border-0 shadow-xl glass-card">
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-slate-900">
              <Calendar className="h-4 w-4 text-indigo-600" />
              Weekly Teaching Timetable (Monday – Saturday)
            </CardTitle>
            <CardDescription>Complete period-by-period teaching allocation across classes</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80">
                    <th className="text-left p-2.5 font-semibold text-slate-600 min-w-[120px]">Period</th>
                    {WEEK_DAYS.map((day) => (
                      <th
                        key={day}
                        className={`text-left p-2.5 font-semibold min-w-[130px] ${
                          day.toLowerCase() === todayName.toLowerCase()
                            ? 'text-purple-700 bg-purple-50/60'
                            : 'text-slate-600'
                        }`}
                      >
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedTeachingSlots.map((slot) => (
                    <tr key={slot.id} className="border-b border-slate-100">
                      <td className="p-2.5 align-top bg-slate-50/40">
                        <div className="font-semibold text-slate-800">{slot.label || `Period ${slot.periodNumber}`}</div>
                        <div className="text-[10px] text-slate-500">{slot.startTime} - {slot.endTime}</div>
                      </td>
                      {slot.isBreak ? (
                        <td colSpan={WEEK_DAYS.length} className="p-2 text-center text-[11px] font-medium text-amber-700 bg-amber-50/40">
                          Break / Recess
                        </td>
                      ) : (
                        WEEK_DAYS.map((day) => {
                          const match = sessions.find(
                            (s) => s.timeSlotId === slot.id && s.dayOfWeek.toLowerCase() === day.toLowerCase(),
                          );
                          if (!match) {
                            return (
                              <td key={day} className="p-2.5 text-slate-300 text-center">
                                —
                              </td>
                            );
                          }
                          const sub = subjectMap.get(match.subjectId);
                          return (
                            <td key={day} className="p-2 align-top">
                              <div className="p-2 rounded-lg bg-indigo-50/70 border border-indigo-100 space-y-0.5">
                                <div className="font-semibold text-indigo-900 truncate">
                                  {sub?.name || match.subjectId}
                                </div>
                                <div className="text-[11px] text-indigo-700 font-medium">
                                  {getClassLabel(match.classId)}
                                </div>
                                <div className="text-[10px] text-slate-500">{match.room || 'Classroom'}</div>
                              </div>
                            </td>
                          );
                        })
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
export default TeacherScheduleTab;
