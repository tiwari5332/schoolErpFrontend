export const ROUTES = {
  DEFAULT_ROUTE: '/',
  LOGIN: '/login',
  SIGNUP: '/signup',
  FORGOT_PASSWORD: '/forgot-password',
  DASHBOARD: '/dashboard',
  ADMIN_DASHBOARD: '/admin',
  ATTENDANCE: '/admin/attendance',
  STUDENTS: '/admin/students',
  ADMISSIONS: '/admin/admissions',
  TEACHERS: '/admin/teachers',
  HR_PAYROLL: '/admin/hr-payroll',
  FEES: '/admin/fees',
  SCHEDULE: '/admin/schedule',
  COMMUNICATION: '/admin/communication',
  ACADEMIC_SETUP: '/admin/academic-setup',
  ADMINS: '/admin/admins',
  REPORTS: '/admin/reports',
  BULK_UPLOAD: '/admin/bulk-upload',
  EXAMS: '/admin/exams',
  PROFILE: '/admin/profile',
  SETTINGS: '/admin/settings',
  CHANGE_PASSWORD: '/change-password',
  STUDENT_PORTAL: '/portal/student',
  NOT_FOUND: '*',
} as const;

export type RouteKey = keyof typeof ROUTES;
export type RoutePath = typeof ROUTES[RouteKey];
