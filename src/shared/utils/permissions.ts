import { ROUTES } from '@/shared/constants/routes';

export interface PermissionUserShape {
  role?: string;
  roleKey?: string;
  roleName?: string;
  isPlatformOwner?: boolean;
  permissions?: string[];
  [key: string]: any;
}

export const ROUTE_PERMISSIONS = {
  DASHBOARD: ['dashboard.view'],
  HR_PAYROLL: [
    'staff.view',
    'staff.create',
    'staff.update',
    'staff.delete',
    'staff.import',
    'attendance.staff.view',
    'attendance.staff.mark',
    'leave.approve',
    'payroll.view',
    'payroll.generate',
    'payroll.pay',
    'hr.settings.manage',
  ],
  ATTENDANCE: [
    'attendance.student.view',
    'attendance.student.mark',
    'attendance.staff.view',
    'attendance.staff.mark',
  ],
  ACADEMIC_SETUP: ['academic.view', 'academic.manage'],
  STUDENTS: ['students.view', 'students.create', 'students.update', 'students.promote'],
  ADMISSIONS: ['students.view', 'students.create'],
  TEACHERS: ['staff.view', 'staff.create', 'staff.update'],
  SCHEDULE: ['timetable.view', 'timetable.manage'],
  EXAMS: ['exams.view', 'exams.create', 'exams.marks.enter', 'exams.publish'],
  COMMUNICATION: ['communication.view', 'communication.send'],
  FEES: ['fees.view', 'fees.manage', 'fees.collect', 'fees.concession', 'fees.refund'],
  ADMINS: ['roles.manage', 'users.manage'],
  REPORTS: ['reports.view', 'reports.export'],
  BULK_UPLOAD: ['students.import', 'staff.import'],
  SETTINGS: ['settings.manage', 'subscription.manage', 'audit.view'],
} as const;

export function getNormalizedRoleKey(user?: PermissionUserShape | null): string {
  if (!user) return '';
  const explicitKey = String(user.roleKey || '').trim().toUpperCase();
  if (explicitKey) return explicitKey;
  return String(user.role || '').trim().toUpperCase().replace(/\s+/g, '_');
}

export function isSuperOrPlatformAdmin(
  user?: PermissionUserShape | null,
  permissions?: string[] | null,
): boolean {
  if (!user) return false;
  if (user.isPlatformOwner) return true;
  const roleKey = getNormalizedRoleKey(user);
  if (roleKey === 'PLATFORM_OWNER' || roleKey === 'SUPER_ADMIN') return true;
  return Array.isArray(permissions) && permissions.includes('*');
}

export function isFlutterOnlyPortalRole(
  user?: PermissionUserShape | null,
  permissions?: string[] | null,
): boolean {
  if (!user) return false;
  const effective = resolveEffectivePermissions(user, permissions);
  if (isSuperOrPlatformAdmin(user, effective)) return false;
  const roleKey = getNormalizedRoleKey(user);
  return roleKey === 'PARENT' || roleKey === 'TEACHER';
}

export function resolveEffectivePermissions(
  user?: PermissionUserShape | null,
  permissions?: string[] | null,
): string[] {
  if (Array.isArray(permissions) && permissions.length > 0) return permissions;
  if (Array.isArray(user?.permissions)) return user.permissions;
  return [];
}

export function hasPermission(
  user: PermissionUserShape | null | undefined,
  permissions: string[] | null | undefined,
  perm: string,
): boolean {
  if (!user) return false;
  const effective = resolveEffectivePermissions(user, permissions);
  if (isSuperOrPlatformAdmin(user, effective)) return true;
  return effective.includes(perm);
}

export function hasAnyPermission(
  user: PermissionUserShape | null | undefined,
  permissions: string[] | null | undefined,
  perms: readonly string[],
): boolean {
  if (!user) return false;
  if (!perms || perms.length === 0) return true;
  const effective = resolveEffectivePermissions(user, permissions);
  if (isSuperOrPlatformAdmin(user, effective)) return true;
  return perms.some((p) => effective.includes(p));
}

export function hasAllPermissions(
  user: PermissionUserShape | null | undefined,
  permissions: string[] | null | undefined,
  perms: readonly string[],
): boolean {
  if (!user) return false;
  if (!perms || perms.length === 0) return true;
  const effective = resolveEffectivePermissions(user, permissions);
  if (isSuperOrPlatformAdmin(user, effective)) return true;
  return perms.every((p) => effective.includes(p));
}

/**
 * Resolves the safest post-login route matching the user's role & permissions[].
 * For example, HR-only users lacking `dashboard.view` land directly on `/admin/hr-payroll`.
 */
export function resolvePostLoginLandingRoute(
  user?: PermissionUserShape | null,
  permissions?: string[] | null,
): string {
  const effective = resolveEffectivePermissions(user, permissions);
  if (isFlutterOnlyPortalRole(user, effective)) return ROUTES.LOGIN;

  const roleKey = getNormalizedRoleKey(user);
  if (roleKey === 'STUDENT') return ROUTES.STUDENT_PORTAL;

  if (isSuperOrPlatformAdmin(user, effective)) return ROUTES.ADMIN_DASHBOARD;

  const candidates: Array<{ path: string; perms: readonly string[] }> = [
    { path: ROUTES.ADMIN_DASHBOARD, perms: ROUTE_PERMISSIONS.DASHBOARD },
    { path: ROUTES.HR_PAYROLL, perms: ROUTE_PERMISSIONS.HR_PAYROLL },
    { path: ROUTES.ATTENDANCE, perms: ROUTE_PERMISSIONS.ATTENDANCE },
    { path: ROUTES.STUDENTS, perms: ROUTE_PERMISSIONS.STUDENTS },
    { path: ROUTES.FEES, perms: ROUTE_PERMISSIONS.FEES },
    { path: ROUTES.TEACHERS, perms: ROUTE_PERMISSIONS.TEACHERS },
    { path: ROUTES.ACADEMIC_SETUP, perms: ROUTE_PERMISSIONS.ACADEMIC_SETUP },
    { path: ROUTES.SCHEDULE, perms: ROUTE_PERMISSIONS.SCHEDULE },
    { path: ROUTES.EXAMS, perms: ROUTE_PERMISSIONS.EXAMS },
    { path: ROUTES.COMMUNICATION, perms: ROUTE_PERMISSIONS.COMMUNICATION },
    { path: ROUTES.ADMINS, perms: ROUTE_PERMISSIONS.ADMINS },
    { path: ROUTES.REPORTS, perms: ROUTE_PERMISSIONS.REPORTS },
    { path: ROUTES.BULK_UPLOAD, perms: ROUTE_PERMISSIONS.BULK_UPLOAD },
    { path: ROUTES.SETTINGS, perms: ROUTE_PERMISSIONS.SETTINGS },
  ];

  for (const candidate of candidates) {
    if (hasAnyPermission(user, effective, candidate.perms)) {
      return candidate.path;
    }
  }

  return ROUTES.PROFILE;
}
