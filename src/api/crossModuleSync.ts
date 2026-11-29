import { queryClient } from './queryClient';
import { queryKeys } from './queryKeys';
import { invalidateHttpCache } from './httpClient';
import { CROSS_MODULE_DEPENDENCY_MAP, SyncMutationDomain } from './cachePolicy';
import {
  useEmployeeStore,
  useStudentStore,
  useAttendanceStore,
  useAcademicStore,
} from '@/store/domainStores';

export { CROSS_MODULE_DEPENDENCY_MAP, type SyncMutationDomain };

/**
 * Synchronizes affected TanStack Query caches, HTTP TTL caches, and Zustand stores
 * after a successful mutation in any ERP module.
 */
export function syncAfterMutation(domain: SyncMutationDomain): void {
  const affected = CROSS_MODULE_DEPENDENCY_MAP[domain] || [];

  for (const target of affected) {
    switch (target) {
      case 'students':
        queryClient.invalidateQueries({ queryKey: queryKeys.students.all });
        invalidateHttpCache('/students');
        useStudentStore.getState().setFilters({});
        break;
      case 'teachers':
        queryClient.invalidateQueries({ queryKey: queryKeys.teachers.all });
        invalidateHttpCache('/staff');
        invalidateHttpCache('/teachers');
        break;
      case 'fees':
        queryClient.invalidateQueries({ queryKey: queryKeys.fees.all });
        invalidateHttpCache('/fees');
        break;
      case 'attendance':
        queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all });
        invalidateHttpCache('/attendance');
        useAttendanceStore.getState().reset();
        break;
      case 'academic':
        queryClient.invalidateQueries({ queryKey: queryKeys.academic.all });
        invalidateHttpCache('/academic');
        useAcademicStore.getState().reset();
        break;
      case 'dashboard':
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
        invalidateHttpCache('/dashboard');
        break;
      case 'exams':
        invalidateHttpCache('/exams');
        invalidateHttpCache('/report-card');
        break;
      case 'timetable':
        invalidateHttpCache('/timetable');
        break;
      case 'communication':
        invalidateHttpCache('/communication');
        break;
      case 'payroll':
        invalidateHttpCache('/payroll');
        useEmployeeStore.getState().setFilters({});
        break;
      case 'reports':
        invalidateHttpCache('/reports');
        break;
      case 'admins':
        invalidateHttpCache('/admins');
        invalidateHttpCache('/users');
        invalidateHttpCache('/roles');
        break;
      case 'audit':
        invalidateHttpCache('/audit-logs');
        break;
      default:
        break;
    }
  }
}
