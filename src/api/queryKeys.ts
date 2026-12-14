/**
 * Centralized Query Key Factory
 * Strictly structures query keys into hierarchical tuples to avoid key collisions
 * and provide predictable invalidation scope across all application modules.
 */

import useAppStore from '@/store';

export function getCacheScopeKey(): string {
  const s = useAppStore.getState();
  const tenantId = s.user?.schoolId || s.user?.tenantId || 'default';
  const sessionId = s.selectedSessionId || 'current';
  return `${tenantId}:${sessionId}`;
}

export const queryKeys = {
  // Authentication & Session
  auth: {
    all: ['auth'] as const,
    user: () => [...queryKeys.auth.all, 'user'] as const,
    me: () => [...queryKeys.auth.all, 'me'] as const,
    permissions: () => [...queryKeys.auth.all, 'permissions'] as const,
  },

  // Academic Sessions
  sessions: {
    all: ['sessions'] as const,
    list: () => [...queryKeys.sessions.all, 'list'] as const,
  },

  // Attendance Domain
  attendance: {
    all: ['attendance'] as const,
    list: (filters: Record<string, any> = {}) =>
      [...queryKeys.attendance.all, 'list', getCacheScopeKey(), { filters }] as const,
    studentDaily: (params: { classId?: string; sectionId?: string; date?: string }) =>
      [...queryKeys.attendance.all, 'studentDaily', getCacheScopeKey(), params] as const,
    studentSummary: (date?: string) =>
      [...queryKeys.attendance.all, 'studentSummary', getCacheScopeKey(), date || ''] as const,
    studentMonthly: (params: { classId?: string; sectionId?: string; month?: string }) =>
      [...queryKeys.attendance.all, 'studentMonthly', getCacheScopeKey(), params] as const,
    lowAttendance: (filters: Record<string, any> = {}) =>
      [...queryKeys.attendance.all, 'lowAttendance', getCacheScopeKey(), filters] as const,
    staffDaily: (date?: string) =>
      [...queryKeys.attendance.all, 'staffDaily', getCacheScopeKey(), date || ''] as const,
    staffMonthly: (month?: string) =>
      [...queryKeys.attendance.all, 'staffMonthly', getCacheScopeKey(), month || ''] as const,
    staffMe: (month?: string) =>
      [...queryKeys.attendance.all, 'staffMe', getCacheScopeKey(), month || ''] as const,
  },

  // Dashboard Domain
  dashboard: {
    all: ['dashboard'] as const,
    summary: () => [...queryKeys.dashboard.all, 'summary'] as const,
    staffAttendance: (date?: string, limit?: number) =>
      [...queryKeys.dashboard.all, 'staffAttendance', { date, limit }] as const,
    communicationBalance: () =>
      [...queryKeys.dashboard.all, 'communicationBalance'] as const,
    pendingActions: () =>
      [...queryKeys.dashboard.all, 'pendingActions'] as const,
    morningOps: () =>
      [...queryKeys.dashboard.all, 'morningOps'] as const,
    feeTrend: (days: number) =>
      [...queryKeys.dashboard.all, 'feeTrend', days] as const,
    calendarEvents: (from: string, to: string) =>
      [...queryKeys.dashboard.all, 'calendarEvents', { from, to }] as const,
    upcomingEvents: (days: number, limit: number) =>
      [...queryKeys.dashboard.all, 'upcomingEvents', { days, limit }] as const,
    quickActions: () =>
      [...queryKeys.dashboard.all, 'quickActions'] as const,
  },

  // Student Management Domain
  students: {
    all: ['students'] as const,
    lists: () => [...queryKeys.students.all, 'list', getCacheScopeKey()] as const,
    list: (filters: Record<string, any> = {}) => [...queryKeys.students.lists(), { filters }] as const,
    details: () => [...queryKeys.students.all, 'detail', getCacheScopeKey()] as const,
    detail: (id: string) => [...queryKeys.students.details(), id] as const,
  },

  // Teacher Management Domain
  teachers: {
    all: ['teachers'] as const,
    lists: () => [...queryKeys.teachers.all, 'list', getCacheScopeKey()] as const,
    list: (filters: Record<string, any> = {}) => [...queryKeys.teachers.lists(), { filters }] as const,
    detail: (id: string) => [...queryKeys.teachers.all, 'detail', getCacheScopeKey(), id] as const,
  },

  // Academic Setup & Hierarchy
  academic: {
    all: ['academic'] as const,
    departments: () => [...queryKeys.academic.all, 'departments', getCacheScopeKey()] as const,
    classes: () => [...queryKeys.academic.all, 'classes', getCacheScopeKey()] as const,
    sections: () => [...queryKeys.academic.all, 'sections', getCacheScopeKey()] as const,
    subjects: () => [...queryKeys.academic.all, 'subjects', getCacheScopeKey()] as const,
    gradeScales: () => [...queryKeys.academic.all, 'gradeScales', getCacheScopeKey()] as const,
    periods: () => [...queryKeys.academic.all, 'periods', getCacheScopeKey()] as const,
    rooms: () => [...queryKeys.academic.all, 'rooms', getCacheScopeKey()] as const,
    houses: () => [...queryKeys.academic.all, 'houses', getCacheScopeKey()] as const,
    subjectMappings: () => [...queryKeys.academic.all, 'subjectMappings', getCacheScopeKey()] as const,
    classSubjects: (classId: string) => [...queryKeys.academic.all, 'classSubjects', getCacheScopeKey(), classId] as const,
    mappings: () => [...queryKeys.academic.all, 'mappings', getCacheScopeKey()] as const,
  },

  // Fee Management Domain
  fees: {
    all: ['fees'] as const,
    lists: () => [...queryKeys.fees.all, 'list', getCacheScopeKey()] as const,
    summary: () => [...queryKeys.fees.all, 'summary', getCacheScopeKey()] as const,
  },
} as const;

export default queryKeys;
