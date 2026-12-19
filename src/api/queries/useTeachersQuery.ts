import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, getCacheScopeKey } from '../queryKeys';
import { CACHE_TTL } from '../queryClient';
import { syncAfterMutation } from '../crossModuleSync';
import { teacherService, TeacherDTO, TeacherFilterParams, CreateTeacherPayload } from '../services/teacherService';
import { useEmployeeStore } from '@/store';
import { toast } from '@/components/ui/Toast';
import { getApiErrorMessage } from '@/utils/errorUtils';

const EMPTY_ARRAY: TeacherDTO[] = [];

export function useTeachersList(
  filters: TeacherFilterParams = {},
  options: { enabled?: boolean } = {},
) {
  const query = useQuery({
    queryKey: queryKeys.teachers.list(filters),
    staleTime: CACHE_TTL.LIST_DATA,
    enabled: options.enabled ?? true,
    queryFn: async () => {
      const list = await teacherService.getTeachers(filters);
      useEmployeeStore.getState().setList(list, getCacheScopeKey());
      return list;
    },
  });

  return {
    teachers: query.data ?? EMPTY_ARRAY,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error ? (query.error as Error).message : null,
    isEmpty: !query.isLoading && (!query.data || query.data.length === 0),
    refetch: query.refetch,
  };
}

export function useTeacherDetail(id: string) {
  const cached = id ? useEmployeeStore.getState().detailsById[id] : undefined;
  const query = useQuery({
    queryKey: queryKeys.teachers.detail(id),
    staleTime: CACHE_TTL.LIST_DATA,
    initialData: cached,
    queryFn: async () => {
      const detail = await teacherService.getTeacherById(id);
      if (detail) {
        useEmployeeStore.getState().setDetail(detail, getCacheScopeKey());
      }
      return detail;
    },
    enabled: Boolean(id),
  });

  return {
    teacher: query.data || null,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error ? (query.error as Error).message : null,
  };
}

export function useCreateTeacher() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (newTeacher: CreateTeacherPayload | Omit<TeacherDTO, 'id'>) =>
      teacherService.createTeacher(newTeacher as any),
    onSuccess: (created) => {
      if (created?.id) {
        useEmployeeStore.getState().upsertEntity(created);
        queryClient.setQueriesData<TeacherDTO[]>(
          { queryKey: queryKeys.teachers.lists() },
          (old) => (Array.isArray(old) ? [created, ...old.filter((t) => t.id !== created.id)] : [created]),
        );
      }
      syncAfterMutation('TEACHER');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Failed to create staff profile.'));
    },
  });
}

export function useOnboardTeacher() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateTeacherPayload) => teacherService.onboardTeacher(payload),
    onSuccess: (created) => {
      if (created?.id) {
        useEmployeeStore.getState().upsertEntity(created);
        queryClient.setQueriesData<TeacherDTO[]>(
          { queryKey: queryKeys.teachers.lists() },
          (old) => (Array.isArray(old) ? [created, ...old.filter((t) => t.id !== created.id)] : [created]),
        );
      }
      syncAfterMutation('TEACHER');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Failed to onboard staff profile.'));
    },
  });
}

export function useUpdateTeacher() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<TeacherDTO> }) =>
      teacherService.updateTeacher(id, updates),
    onSuccess: (updated, { id }) => {
      if (updated?.id) {
        useEmployeeStore.getState().upsertEntity(updated);
        queryClient.setQueryData(queryKeys.teachers.detail(id), (prev: any) =>
          prev && typeof prev === 'object' && 'staff' in prev && prev.staff
            ? { ...prev, staff: { ...prev.staff, ...updated } }
            : updated,
        );
        queryClient.setQueriesData<TeacherDTO[]>(
          { queryKey: queryKeys.teachers.lists() },
          (old) => (Array.isArray(old) ? old.map((t) => (t.id === id ? { ...t, ...updated } : t)) : old),
        );
      } else {
        queryClient.invalidateQueries({ queryKey: queryKeys.teachers.detail(id) });
        queryClient.invalidateQueries({ queryKey: queryKeys.teachers.lists() });
      }
      syncAfterMutation('TEACHER');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Failed to update staff profile.'));
    },
  });
}

export function useDeleteTeacher() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => teacherService.deleteTeacher(id),
    onSuccess: (_res, id) => {
      useEmployeeStore.getState().removeEntity(id);
      queryClient.removeQueries({ queryKey: queryKeys.teachers.detail(id) });
      queryClient.setQueriesData<TeacherDTO[]>(
        { queryKey: queryKeys.teachers.lists() },
        (old) => (Array.isArray(old) ? old.filter((t) => t.id !== id) : old),
      );
      syncAfterMutation('TEACHER');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Failed to delete staff member.'));
    },
  });
}
