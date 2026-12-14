import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, getCacheScopeKey } from '../queryKeys';
import { CACHE_TTL } from '../queryClient';
import { academicService } from '../services/academicService';
import { useAcademicStore } from '@/store';
import { Department, SetupSubject, GradeScale, WorkingDaysConfig, Classroom, SchoolHouse } from '../../features/academic-setup/Constants';

const EMPTY_ARRAY: any[] = [];

export function useDepartmentsQuery(options?: { enabled?: boolean }) {
  const query = useQuery({
    queryKey: queryKeys.academic.departments(),
    staleTime: CACHE_TTL.REFERENCE_DATA,
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const data = await academicService.getDepartments();
      useAcademicStore.getState().setReferenceData({ departments: data }, getCacheScopeKey());
      return data;
    },
  });

  return {
    departments: Array.isArray(query.data) ? query.data : EMPTY_ARRAY,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useClassesQuery(options?: { enabled?: boolean }) {
  const query = useQuery({
    queryKey: queryKeys.academic.classes(),
    staleTime: CACHE_TTL.REFERENCE_DATA,
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const data = await academicService.getClasses();
      useAcademicStore.getState().setReferenceData({ classes: data }, getCacheScopeKey());
      return data;
    },
  });

  return {
    classes: Array.isArray(query.data) ? query.data : EMPTY_ARRAY,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useSubjectsQuery(options?: { enabled?: boolean }) {
  const query = useQuery({
    queryKey: queryKeys.academic.subjects(),
    staleTime: CACHE_TTL.REFERENCE_DATA,
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const data = await academicService.getSubjects();
      useAcademicStore.getState().setReferenceData({ subjects: data }, getCacheScopeKey());
      return data;
    },
  });

  return {
    subjects: Array.isArray(query.data) ? query.data : EMPTY_ARRAY,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useGradeScalesQuery() {
  const query = useQuery({
    queryKey: queryKeys.academic.gradeScales(),
    queryFn: () => academicService.getGradeScales(),
    retry: 1,
  });

  return {
    gradeScales: Array.isArray(query.data) ? query.data : EMPTY_ARRAY,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useCreateSubjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<SetupSubject, 'id'>) => academicService.createSubject(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.subjects() });
    },
  });
}

export function useUpdateSubjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<SetupSubject> }) =>
      academicService.updateSubject(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.subjects() });
    },
  });
}

export function useDeleteSubjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => academicService.deleteSubject(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.subjects() });
    },
  });
}

export function useAssignClassSubjectsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ classId, subjectIds }: { classId: string; subjectIds: string[] }) =>
      academicService.assignClassSubjects(classId, subjectIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.classes() });
    },
  });
}

export function useUpsertGradeScaleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Omit<GradeScale, 'id'> }) =>
      academicService.upsertGradeScale(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.gradeScales() });
    },
  });
}

export function useDeleteGradeScaleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => academicService.deleteGradeScale(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.gradeScales() });
    },
  });
}

export function usePeriodsQuery() {
  const query = useQuery({
    queryKey: queryKeys.academic.periods(),
    queryFn: () => academicService.getPeriods(),
    retry: 1,
  });

  return {
    periodsConfig: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useSavePeriodsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (config: WorkingDaysConfig) => academicService.savePeriods(config),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.periods() });
    },
  });
}

export function useSubjectMappingsQuery() {
  const query = useQuery({
    queryKey: queryKeys.academic.subjectMappings(),
    queryFn: () => academicService.getSubjectMappings(),
    retry: 1,
  });

  return {
    subjectMappings: query.data || {},
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}

export function useUpsertSubjectMappingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sectionId, subjectId, teacherId }: { sectionId: string; subjectId: string; teacherId: string | null }) =>
      academicService.upsertSubjectMapping(sectionId, subjectId, teacherId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.subjectMappings() });
    },
  });
}

export function useAssignStudentsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sectionId, studentIds }: { sectionId: string; studentIds: string[] }) =>
      academicService.assignStudentsToSection(sectionId, studentIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.classes() });
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all });
    },
  });
}

export function useUnassignStudentsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sectionId, studentIds }: { sectionId: string; studentIds: string[] }) =>
      academicService.unassignStudentsFromSection(sectionId, studentIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.classes() });
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all });
    },
  });
}

export function useGenerateRollNumbersMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sectionId, sortBy }: { sectionId: string; sortBy?: 'firstName' | 'lastName' | 'admissionNo' }) =>
      academicService.generateRollNumbers(sectionId, sortBy),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all });
    },
  });
}

export function usePromoteStudentsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Parameters<typeof academicService.promoteStudents>[0]) =>
      academicService.promoteStudents(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.classes() });
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all });
    },
  });
}

export function useRoomsQuery() {
  const query = useQuery({
    queryKey: queryKeys.academic.rooms(),
    queryFn: () => academicService.getRooms(),
    retry: 1,
  });
  return {
    rooms: Array.isArray(query.data) ? query.data : EMPTY_ARRAY,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}

export function useCreateRoomMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<Classroom, 'id'>) => academicService.createRoom(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.academic.rooms() }),
  });
}

export function useDeleteRoomMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (roomId: string) => academicService.deleteRoom(roomId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.academic.rooms() }),
  });
}

export function useHousesQuery() {
  const query = useQuery({
    queryKey: queryKeys.academic.houses(),
    queryFn: () => academicService.getHouses(),
    retry: 1,
  });
  return {
    houses: Array.isArray(query.data) ? query.data : EMPTY_ARRAY,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}

export function useCreateHouseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<SchoolHouse, 'id'>) => academicService.createHouse(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.academic.houses() }),
  });
}

export function useDeleteHouseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (houseId: string) => academicService.deleteHouse(houseId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.academic.houses() }),
  });
}

export function useSaveDepartmentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dept: Partial<Department>) => academicService.saveDepartment(dept),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.departments() });
    },
  });
}

export function useDeleteDepartmentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicService.deleteDepartment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.departments() });
    },
  });
}

export function useSaveClassMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (cls: Parameters<typeof academicService.saveClass>[0]) => academicService.saveClass(cls),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.classes() });
    },
  });
}

export function useDeleteClassMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicService.deleteClass(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.classes() });
    },
  });
}

export function useCreateSectionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Parameters<typeof academicService.createSection>[0]) => academicService.createSection(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.classes() });
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.sections() });
    },
  });
}

export function useUpdateSectionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ sectionId, payload }: { sectionId: string; payload: Parameters<typeof academicService.updateSection>[1] }) =>
      academicService.updateSection(sectionId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.classes() });
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.sections() });
    },
  });
}

export function useDeleteSectionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sectionId: string) => academicService.deleteSection(sectionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.classes() });
      queryClient.invalidateQueries({ queryKey: queryKeys.academic.sections() });
    },
  });
}
