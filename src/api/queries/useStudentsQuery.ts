import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, getCacheScopeKey } from '../queryKeys';
import { CACHE_TTL } from '../queryClient';
import { syncAfterMutation } from '../crossModuleSync';
import { studentService, StudentDTO, StudentFilterParams } from '../services/studentService';
import { useStudentStore } from '@/store';

const EMPTY_ARRAY: StudentDTO[] = [];

/**
 * Custom Hook: Fetch list of students with query key factory & filter state
 */
export function useStudentsList(filters: StudentFilterParams = {}) {
  const query = useQuery({
    queryKey: queryKeys.students.list(filters),
    staleTime: CACHE_TTL.LIST_DATA,
    queryFn: async () => {
      const list = await studentService.getStudents(filters);
      useStudentStore.getState().setList(list, getCacheScopeKey());
      return list;
    },
  });

  return {
    students: query.data ?? EMPTY_ARRAY,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error ? (query.error as Error).message : null,
    isEmpty: !query.isLoading && (!query.data || query.data.length === 0),
    refetch: query.refetch,
  };
}

/**
 * Custom Hook: Fetch single student by ID
 */
export function useStudentDetail(id: string) {
  const query = useQuery({
    queryKey: queryKeys.students.detail(id),
    staleTime: CACHE_TTL.LIST_DATA,
    queryFn: async () => {
      const detail = await studentService.getStudentById(id);
      const studentRecord = (detail as any)?.student || detail;
      if (studentRecord?.id) {
        useStudentStore.getState().setDetail(studentRecord, getCacheScopeKey());
      }
      return detail;
    },
    enabled: Boolean(id),
  });

  return {
    student: query.data || null,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error ? (query.error as Error).message : null,
  };
}

/**
 * Custom Hook: Create Student Mutation with Direct Store & Cache Synchronization
 */
export function useCreateStudent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (newStudent: Omit<StudentDTO, 'id'>) => studentService.createStudent(newStudent),
    onSuccess: (created) => {
      if (created?.id) {
        useStudentStore.getState().upsertEntity(created);
        queryClient.setQueriesData<StudentDTO[]>(
          { queryKey: queryKeys.students.lists() },
          (old) => (Array.isArray(old) ? [created, ...old.filter((s) => s.id !== created.id)] : [created]),
        );
      } else {
        queryClient.invalidateQueries({ queryKey: queryKeys.students.lists() });
      }
      syncAfterMutation('STUDENT');
    },
  });
}

/**
 * Custom Hook: Update Student Mutation with Optimistic Updates
 */
export function useUpdateStudent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<StudentDTO> }) =>
      studentService.updateStudent(id, updates),
    onMutate: async ({ id, updates }) => {
      // Cancel ongoing queries to avoid overwriting optimistic update
      await queryClient.cancelQueries({ queryKey: queryKeys.students.detail(id) });
      const previousStudent = queryClient.getQueryData<any>(queryKeys.students.detail(id));

      // Optimistically update cache without flattening detail bundle structure
      if (previousStudent) {
        if (previousStudent.student && typeof previousStudent.student === 'object') {
          queryClient.setQueryData(queryKeys.students.detail(id), {
            ...previousStudent,
            student: { ...previousStudent.student, ...updates },
          });
        } else {
          queryClient.setQueryData<StudentDTO>(queryKeys.students.detail(id), {
            ...previousStudent,
            ...updates,
          });
        }
      }

      return { previousStudent };
    },
    onSuccess: (updated) => {
      if (updated?.id) {
        useStudentStore.getState().upsertEntity(updated);
      }
      syncAfterMutation('STUDENT');
    },
    onError: (_err, { id }, context) => {
      // Rollback on error
      if (context?.previousStudent) {
        queryClient.setQueryData(queryKeys.students.detail(id), context.previousStudent);
      }
    },
    onSettled: (_data, _err, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.detail(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.students.lists() });
    },
  });
}

/**
 * Custom Hook: Delete Student Mutation
 */
export function useDeleteStudent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (arg: string | { id: string; permanent?: boolean }) =>
      typeof arg === 'string'
        ? studentService.deleteStudent(arg, true)
        : studentService.deleteStudent(arg.id, arg.permanent ?? true),
    onSuccess: (_res, arg) => {
      const deletedId = typeof arg === 'string' ? arg : arg.id;
      const permanent = typeof arg === 'string' ? true : (arg.permanent ?? true);
      if (permanent) {
        useStudentStore.getState().removeEntity(deletedId);
        queryClient.removeQueries({ queryKey: queryKeys.students.detail(deletedId) });
        queryClient.setQueriesData<StudentDTO[]>(
          { queryKey: queryKeys.students.lists() },
          (old) => (Array.isArray(old) ? old.filter((s) => s.id !== deletedId) : old),
        );
      } else {
        const existing = useStudentStore.getState().getById(deletedId);
        if (existing) {
          useStudentStore.getState().upsertEntity({ ...existing, status: 'Inactive' });
        }
        queryClient.setQueriesData<StudentDTO[]>(
          { queryKey: queryKeys.students.lists() },
          (old) =>
            Array.isArray(old)
              ? old.map((s) => (s.id === deletedId ? { ...s, status: 'Inactive' } : s))
              : old,
        );
        queryClient.invalidateQueries({ queryKey: queryKeys.students.detail(deletedId) });
      }
      syncAfterMutation('STUDENT');
    },
  });
}

export function useUpdateStudentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { status: 'ACTIVE' | 'INACTIVE' | 'TRANSFERRED' | 'ALUMNI' | 'SUSPENDED'; reason?: string; effectiveDate?: string };
    }) => studentService.updateStatus(id, payload),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.detail(vars.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.students.lists() });
      syncAfterMutation('STUDENT');
    },
  });
}

export function useBulkUpdateStudentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      studentIds: string[];
      status: 'ACTIVE' | 'INACTIVE' | 'TRANSFERRED' | 'ALUMNI' | 'SUSPENDED';
      reason?: string;
    }) => studentService.bulkUpdateStatus(payload),
    onSuccess: (_res, payload) => {
      const ids = new Set(payload.studentIds);
      const formattedStatus =
        payload.status.charAt(0) + payload.status.slice(1).toLowerCase();
      queryClient.setQueriesData<StudentDTO[]>(
        { queryKey: queryKeys.students.lists() },
        (old) =>
          Array.isArray(old)
            ? old.map((s) => (ids.has(s.id) ? { ...s, status: formattedStatus } : s))
            : old,
      );
      payload.studentIds.forEach((id) => {
        const existing = useStudentStore.getState().getById(id);
        if (existing) {
          useStudentStore.getState().upsertEntity({ ...existing, status: formattedStatus });
        }
      });
      syncAfterMutation('STUDENT');
    },
  });
}

export function useAutoAssignRollNumbers() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      classId: string;
      sectionId?: string;
      sortBy?: 'NAME' | 'ADMISSION_NO';
      prefix?: string;
      startFrom?: number;
      padDigits?: number;
    }) => studentService.autoAssignRollNumbers(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.lists() });
      syncAfterMutation('STUDENT');
    },
  });
}
