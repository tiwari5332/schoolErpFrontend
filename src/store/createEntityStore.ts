import { create, StoreApi, UseBoundStore } from 'zustand';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface EntityStoreState<T extends { id: string }> {
  entities: Record<string, T>;
  ids: string[];
  detailsById: Record<string, T>;
  isLoading: boolean;
  error: string | null;
  lastFetchedAt: number | null;
  scopeKey: string | null;
  pagination: PaginationMeta;
  filters: Record<string, any>;

  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setFilters: (filters: Record<string, any>) => void;
  setPagination: (pagination: Partial<PaginationMeta>) => void;
  setList: (items: T[], scopeKey?: string, pagination?: Partial<PaginationMeta>) => void;
  setDetail: (item: T, scopeKey?: string) => void;
  upsertEntity: (item: T) => void;
  removeEntity: (id: string) => void;
  getById: (id: string) => T | undefined;
  isStale: (ttlMs: number, currentScopeKey?: string) => boolean;
  reset: () => void;
}

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  pageSize: 20,
  total: 0,
  totalPages: 1,
};

/**
 * Factory for normalized, memory-only (non-persisted) Zustand entity stores.
 * Ensures tenant/session isolation via scopeKey and O(1) CRUD synchronization.
 */
export function createEntityStore<T extends { id: string }>(
  defaultFilters: Record<string, any> = {},
): UseBoundStore<StoreApi<EntityStoreState<T>>> {
  return create<EntityStoreState<T>>((set, get) => ({
    entities: {},
    ids: [],
    detailsById: {},
    isLoading: false,
    error: null,
    lastFetchedAt: null,
    scopeKey: null,
    pagination: { ...DEFAULT_PAGINATION },
    filters: { ...defaultFilters },

    setLoading: (isLoading) => set({ isLoading }),
    setError: (error) => set({ error, isLoading: false }),

    setFilters: (filters) =>
      set((state) => ({
        filters: { ...state.filters, ...filters },
        pagination: { ...state.pagination, page: 1 },
      })),

    setPagination: (pagination) =>
      set((state) => ({
        pagination: { ...state.pagination, ...pagination },
      })),

    setList: (items, scopeKey, pagination) =>
      set((state) => {
        const entities: Record<string, T> = {};
        const ids: string[] = [];
        for (const item of items) {
          if (!item?.id) continue;
          entities[item.id] = item;
          ids.push(item.id);
        }
        const total = pagination?.total ?? items.length;
        const pageSize = pagination?.pageSize ?? state.pagination.pageSize;
        return {
          entities,
          ids,
          isLoading: false,
          error: null,
          lastFetchedAt: Date.now(),
          scopeKey: scopeKey ?? state.scopeKey,
          pagination: {
            ...state.pagination,
            ...pagination,
            total,
            totalPages: Math.max(1, Math.ceil(total / Math.max(1, pageSize))),
          },
        };
      }),

    setDetail: (item, scopeKey) =>
      set((state) => {
        if (!item?.id) return state;
        return {
          entities: { ...state.entities, [item.id]: { ...state.entities[item.id], ...item } },
          detailsById: { ...state.detailsById, [item.id]: item },
          scopeKey: scopeKey ?? state.scopeKey,
          isLoading: false,
          error: null,
        };
      }),

    upsertEntity: (item) =>
      set((state) => {
        if (!item?.id) return state;
        const exists = Boolean(state.entities[item.id]);
        const merged = exists ? { ...state.entities[item.id], ...item } : item;
        const nextIds = exists ? state.ids : [item.id, ...state.ids];
        const nextTotal = exists ? state.pagination.total : state.pagination.total + 1;
        return {
          entities: { ...state.entities, [item.id]: merged },
          ids: nextIds,
          detailsById: state.detailsById[item.id]
            ? { ...state.detailsById, [item.id]: { ...state.detailsById[item.id], ...item } }
            : state.detailsById,
          pagination: {
            ...state.pagination,
            total: nextTotal,
            totalPages: Math.max(1, Math.ceil(nextTotal / Math.max(1, state.pagination.pageSize))),
          },
        };
      }),

    removeEntity: (id) =>
      set((state) => {
        if (!state.entities[id] && !state.detailsById[id]) return state;
        const nextEntities = { ...state.entities };
        delete nextEntities[id];
        const nextDetails = { ...state.detailsById };
        delete nextDetails[id];
        const nextIds = state.ids.filter((x) => x !== id);
        const nextTotal = Math.max(0, state.pagination.total - 1);
        const totalPages = Math.max(1, Math.ceil(nextTotal / Math.max(1, state.pagination.pageSize)));
        return {
          entities: nextEntities,
          ids: nextIds,
          detailsById: nextDetails,
          pagination: {
            ...state.pagination,
            total: nextTotal,
            totalPages,
            page: Math.min(state.pagination.page, totalPages),
          },
        };
      }),

    getById: (id) => {
      const s = get();
      return s.detailsById[id] || s.entities[id];
    },

    isStale: (ttlMs, currentScopeKey) => {
      const s = get();
      if (!s.lastFetchedAt) return true;
      if (currentScopeKey && s.scopeKey && s.scopeKey !== currentScopeKey) return true;
      return Date.now() - s.lastFetchedAt > ttlMs;
    },

    reset: () =>
      set({
        entities: {},
        ids: [],
        detailsById: {},
        isLoading: false,
        error: null,
        lastFetchedAt: null,
        scopeKey: null,
        pagination: { ...DEFAULT_PAGINATION },
        filters: { ...defaultFilters },
      }),
  }));
}
