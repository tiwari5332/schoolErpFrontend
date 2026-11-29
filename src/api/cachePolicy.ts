export const CACHE_TTL = {
  SCHOOL_CONFIG: 15 * 60 * 1000,   // 15 minutes
  REFERENCE_DATA: 15 * 60 * 1000,  // 15 minutes (classes, sections, subjects, departments)
  LIST_DATA: 2 * 60 * 1000,        // 2 minutes (employees, students)
  VOLATILE_DATA: 60 * 1000,        // 60 seconds (attendance, fee transactions, dashboard stats)
} as const;

export type SyncMutationDomain =
  | 'ADMISSION'
  | 'STUDENT'
  | 'TEACHER'
  | 'LEAVE'
  | 'FEE'
  | 'ATTENDANCE'
  | 'ACADEMIC'
  | 'EXAM'
  | 'TIMETABLE'
  | 'COMMUNICATION'
  | 'ADMIN'
  | 'BULK_IMPORT';

export const CROSS_MODULE_DEPENDENCY_MAP: Record<SyncMutationDomain, string[]> = {
  ADMISSION: ['students', 'fees', 'dashboard', 'reports'],
  STUDENT: ['students', 'fees', 'dashboard', 'attendance', 'reports'],
  TEACHER: ['teachers', 'dashboard', 'timetable', 'reports'],
  LEAVE: ['teachers', 'payroll', 'dashboard', 'reports'],
  FEE: ['fees', 'students', 'dashboard', 'reports'],
  ATTENDANCE: ['attendance', 'dashboard', 'reports'],
  ACADEMIC: ['academic', 'students', 'attendance', 'timetable', 'exams', 'reports'],
  EXAM: ['exams', 'students', 'reports'],
  TIMETABLE: ['timetable', 'academic'],
  COMMUNICATION: ['communication'],
  ADMIN: ['admins', 'audit'],
  BULK_IMPORT: ['students', 'teachers', 'fees', 'dashboard', 'reports'],
};

export function isCancelledError(err: any): boolean {
  return Boolean(err?.isCancelled || err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError');
}
