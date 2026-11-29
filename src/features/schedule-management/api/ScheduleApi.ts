import httpClient, { cachedGet } from '../../../api/httpClient';
import { CACHE_TTL } from '../../../api/cachePolicy';
import { syncAfterMutation } from '../../../api/crossModuleSync';
import {
  TimeSlot,
  Subject,
  Teacher,
  ClassSection,
  ScheduleSession,
  DAYS_OF_WEEK,
} from '../Constants';
import teacherService from '../../../api/services/teacherService';

export function dayNameToNumber(day: string | number): number {
  if (typeof day === 'number') return day;
  const idx = DAYS_OF_WEEK.findIndex((d) => d.toLowerCase() === String(day).toLowerCase());
  return idx >= 0 ? idx + 1 : 1;
}

export function dayNumberToName(day: number | string): string {
  if (typeof day === 'string' && isNaN(Number(day))) return day;
  const num = Number(day);
  return DAYS_OF_WEEK[num - 1] || 'Monday';
}

export const ScheduleApi = {
  getTimeSlots: async (): Promise<TimeSlot[]> => {
    const res = await cachedGet<any>('/api/timetable/periods', { ttlMs: CACHE_TTL.REFERENCE_DATA });
    const items = res.data?.data?.items || res.data?.items || [];
    if (!Array.isArray(items)) return [];
    return items.map((p: any, idx: number) => ({
      id: p.id,
      periodNumber: p.order || idx + 1,
      startTime: p.startTime,
      endTime: p.endTime,
      isBreak: Boolean(p.isBreak),
      label: p.name,
    }));
  },

  getSubjects: async (): Promise<Subject[]> => {
    const res = await cachedGet<any>('/api/academic/subjects', { ttlMs: CACHE_TTL.REFERENCE_DATA });
    const items = res.data?.data?.items || res.data?.items || [];
    if (!Array.isArray(items)) return [];
    const colors = [
      { color: 'indigo', colorCode: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
      { color: 'cyan', colorCode: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
      { color: 'emerald', colorCode: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
      { color: 'amber', colorCode: 'bg-amber-50 text-amber-800 border-amber-200' },
      { color: 'rose', colorCode: 'bg-rose-50 text-rose-800 border-rose-200' },
      { color: 'purple', colorCode: 'bg-purple-50 text-purple-800 border-purple-200' },
    ];
    return items.map((s: any, i: number) => ({
      id: s.id,
      name: s.name,
      code: s.code || '',
      department: s.department || 'General',
      color: colors[i % colors.length].color,
      colorCode: colors[i % colors.length].colorCode,
    }));
  },

  getTeachers: async (): Promise<Teacher[]> => {
    try {
      const data = await teacherService.getTeachers();
      return data.map((t) => ({
        id: t.id,
        name: t.name,
        subjectSpecialty: (t.subjects && t.subjects.length > 0 ? t.subjects[0] : t.department) || 'Faculty',
      }));
    } catch {
      return [];
    }
  },

  getClasses: async (): Promise<Array<ClassSection & { parentClassId: string; sectionId: string }>> => {
    const res = await cachedGet<any>('/api/academic/classes', { ttlMs: CACHE_TTL.REFERENCE_DATA });
    const items = res.data?.data?.items || res.data?.items || [];
    if (!Array.isArray(items)) return [];

    const flattened: Array<ClassSection & { parentClassId: string; sectionId: string }> = [];
    items.forEach((cls: any) => {
      const secs = Array.isArray(cls.sections) ? cls.sections : [];
      secs.forEach((sec: any) => {
        flattened.push({
          id: sec.id,
          parentClassId: cls.id,
          sectionId: sec.id,
          grade: cls.name,
          section: sec.name,
        });
      });
    });
    return flattened;
  },

  getSessionsByClass: async (classId: string, sectionId: string): Promise<ScheduleSession[]> => {
    if (!classId || !sectionId) return [];
    const res = await cachedGet<any>('/api/timetable/class', {
      params: { classId, sectionId },
      ttlMs: CACHE_TTL.LIST_DATA,
    });
    const entries = res.data?.data?.entries || res.data?.entries || [];
    return Array.isArray(entries)
      ? entries.map((e: any) => ({
          id: e.id,
          dayOfWeek: dayNumberToName(e.dayOfWeek),
          timeSlotId: e.periodId,
          classId: e.sectionId,
          subjectId: e.subjectId,
          teacherId: e.teacherId,
          room: e.room || 'Classroom',
        }))
      : [];
  },

  getSessionsByTeacher: async (staffId: string): Promise<ScheduleSession[]> => {
    if (!staffId) return [];
    const res = await httpClient.get<any>('/api/timetable/teacher', {
      params: { staffId },
    });
    const entries = res.data?.data?.entries || res.data?.entries || [];
    return Array.isArray(entries)
      ? entries.map((e: any) => ({
          id: e.id,
          dayOfWeek: dayNumberToName(e.dayOfWeek),
          timeSlotId: e.periodId,
          classId: e.sectionId,
          subjectId: e.subjectId,
          teacherId: e.teacherId,
          room: e.room || 'Classroom',
        }))
      : [];
  },

  saveSession: async (payload: {
    classId: string;
    sectionId: string;
    dayOfWeek: string;
    periodId: string;
    subjectId: string;
    teacherId: string;
    room?: string;
  }): Promise<ScheduleSession> => {
    const res = await httpClient.put<any>('/api/timetable/entries', {
      classId: payload.classId,
      sectionId: payload.sectionId,
      dayOfWeek: dayNameToNumber(payload.dayOfWeek),
      periodId: payload.periodId,
      subjectId: payload.subjectId,
      teacherId: payload.teacherId,
      room: payload.room || null,
    });
    const e = res.data?.data || res.data;
    return {
      id: e.id,
      dayOfWeek: dayNumberToName(e.dayOfWeek),
      timeSlotId: e.periodId,
      classId: e.sectionId,
      subjectId: e.subjectId,
      teacherId: e.teacherId,
      room: e.room || 'Classroom',
    };
  },

  deleteSession: async (entryId: string): Promise<void> => {
    await httpClient.delete(`/api/timetable/entries/${entryId}`);
  },
};

export default ScheduleApi;
