import { useMutation, useQuery } from '@tanstack/react-query';
import { queryKeys } from '../queryKeys';
import { CACHE_TTL } from '../queryClient';
import { syncAfterMutation } from '../crossModuleSync';
import attendanceService, {
  LowAttendanceQueryParams,
  MarkStaffAttendancePayload,
  MarkStudentAttendancePayload,
  NotifyLowAttendancePayload,
  StaffSelfCheckInPayload,
} from '../services/attendanceService';

export function useStudentAttendanceQuery(
  params: { classId: string; sectionId: string; date: string },
  options: { enabled?: boolean } = {},
) {
  const isReady = Boolean(params.classId && params.sectionId && params.date);
  return useQuery({
    queryKey: queryKeys.attendance.studentDaily(params),
    staleTime: CACHE_TTL.VOLATILE_DATA,
    enabled: (options.enabled ?? true) && isReady,
    queryFn: ({ signal }) => attendanceService.getStudentAttendance(params, signal),
  });
}

export function useStudentAttendanceSummaryQuery(
  date: string,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: queryKeys.attendance.studentSummary(date),
    staleTime: CACHE_TTL.VOLATILE_DATA,
    enabled: (options.enabled ?? true) && Boolean(date),
    queryFn: ({ signal }) => attendanceService.getStudentSummary(date, signal),
  });
}

export function useStudentMonthlyAttendanceQuery(
  params: { classId: string; sectionId: string; month: string },
  options: { enabled?: boolean } = {},
) {
  const isReady = Boolean(params.classId && params.sectionId && params.month);
  return useQuery({
    queryKey: queryKeys.attendance.studentMonthly(params),
    staleTime: CACHE_TTL.VOLATILE_DATA,
    enabled: (options.enabled ?? true) && isReady,
    queryFn: ({ signal }) => attendanceService.getStudentMonthly(params, signal),
  });
}

export function useStudentLowAttendanceQuery(
  params: LowAttendanceQueryParams = {},
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: queryKeys.attendance.lowAttendance(params),
    staleTime: CACHE_TTL.VOLATILE_DATA,
    enabled: options.enabled ?? true,
    queryFn: ({ signal }) => attendanceService.getStudentLowAttendance(params, signal),
  });
}

export function useStaffAttendanceQuery(
  date: string,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: queryKeys.attendance.staffDaily(date),
    staleTime: CACHE_TTL.VOLATILE_DATA,
    enabled: (options.enabled ?? true) && Boolean(date),
    queryFn: ({ signal }) => attendanceService.getStaffAttendance(date, signal),
  });
}

export function useStaffMonthlyAttendanceQuery(
  month: string,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: queryKeys.attendance.staffMonthly(month),
    staleTime: CACHE_TTL.VOLATILE_DATA,
    enabled: (options.enabled ?? true) && Boolean(month),
    queryFn: ({ signal }) => attendanceService.getStaffMonthly(month, signal),
  });
}

export function useMyStaffAttendanceQuery(
  month?: string,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: queryKeys.attendance.staffMe(month),
    staleTime: CACHE_TTL.VOLATILE_DATA,
    enabled: options.enabled ?? true,
    queryFn: ({ signal }) => attendanceService.getMyStaffAttendance(month, signal),
  });
}

export function useMarkStudentAttendanceMutation() {
  return useMutation({
    mutationFn: (payload: MarkStudentAttendancePayload) =>
      attendanceService.markStudentAttendance(payload),
    onSuccess: () => {
      syncAfterMutation('ATTENDANCE');
    },
  });
}

export function useNotifyLowAttendanceMutation() {
  return useMutation({
    mutationFn: (payload: NotifyLowAttendancePayload) =>
      attendanceService.notifyLowAttendance(payload),
    onSuccess: () => {
      syncAfterMutation('ATTENDANCE');
    },
  });
}

export function useMarkStaffAttendanceMutation() {
  return useMutation({
    mutationFn: (payload: MarkStaffAttendancePayload) =>
      attendanceService.markStaffAttendance(payload),
    onSuccess: () => {
      syncAfterMutation('ATTENDANCE');
    },
  });
}

export function useStaffSelfCheckInMutation() {
  return useMutation({
    mutationFn: (payload: StaffSelfCheckInPayload) =>
      attendanceService.staffSelfCheckIn(payload),
    onSuccess: () => {
      syncAfterMutation('ATTENDANCE');
    },
  });
}
