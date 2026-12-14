import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../queryKeys';
import { adminService, AdminDTO, AdminFilterParams } from '../services/adminService';

const EMPTY_ARRAY: AdminDTO[] = [];

export function useAdminsList(filters: AdminFilterParams = {}) {
  const query = useQuery({
    queryKey: ['admins', filters.search, filters.department, filters.role],
    queryFn: () => adminService.getAdmins(filters),
  });

  const raw = query.data;
  const list: AdminDTO[] = Array.isArray(raw)
    ? raw
    : (raw && typeof raw === 'object' && Array.isArray((raw as any).data)
        ? (raw as any).data
        : EMPTY_ARRAY);

  return {
    admins: list,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error ? (query.error as Error).message : null,
    isEmpty: !query.isLoading && list.length === 0,
    refetch: query.refetch,
  };
}

export function useCreateAdmin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (newAdmin: { name: string; email: string; phone?: string; roleId: string }) =>
      adminService.createAdmin(newAdmin),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
    },
  });
}

export function useUpdateAdmin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<AdminDTO> }) =>
      adminService.updateAdmin(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
    },
  });
}

export function useDeleteAdmin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => adminService.deleteAdmin(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
    },
  });
}
