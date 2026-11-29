import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, getCacheScopeKey } from '../queryKeys';
import { CACHE_TTL } from '../queryClient';
import { syncAfterMutation } from '../crossModuleSync';
import { feeService, FeeRecordDTO } from '../services/feeService';
import { useFeeStore } from '@/store';

const EMPTY_ARRAY: FeeRecordDTO[] = [];

export function useFeesList(params: Record<string, any> = {}) {
  const query = useQuery({
    queryKey: [...queryKeys.fees.lists(), params],
    staleTime: CACHE_TTL.VOLATILE_DATA,
    queryFn: async () => {
      const list = await feeService.getFees(params);
      useFeeStore.getState().setList(list, getCacheScopeKey());
      return list;
    },
  });

  return {
    fees: query.data ?? EMPTY_ARRAY,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error ? (query.error as Error).message : null,
    refetch: query.refetch,
  };
}

export function useCreateFeeRecord() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (record: Omit<FeeRecordDTO, 'id'>) => feeService.createFeeRecord(record),
    onSuccess: (created) => {
      if (created?.id) {
        useFeeStore.getState().upsertEntity(created);
        queryClient.setQueriesData<FeeRecordDTO[]>(
          { queryKey: queryKeys.fees.lists() },
          (old) => (Array.isArray(old) ? [created, ...old.filter((f) => f.id !== created.id)] : [created]),
        );
      }
      syncAfterMutation('FEE');
    },
  });
}
