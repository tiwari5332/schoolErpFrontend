import { create } from 'zustand';
import { createEntityStore } from './createEntityStore';
import type { TeacherDTO } from '@/api/services/teacherService';
import type { StudentDTO } from '@/api/services/studentService';
import type { FeeRecordDTO } from '@/api/services/feeService';

export const useEmployeeStore = createEntityStore<TeacherDTO>({ search: '', department: 'all', status: 'all' });
export const useStudentStore = createEntityStore<StudentDTO>({ search: '', classId: 'all', status: 'all' });
export const useFeeStore = createEntityStore<FeeRecordDTO>({ search: '', classId: 'all', status: 'all' });
export const useAttendanceStore = createEntityStore<{ id: string; [key: string]: any }>({});

export interface AcademicStoreState {
  classes: any[];
  sections: any[];
  subjects: any[];
  departments: any[];
  sessions: any[];
  scopeKey: string | null;
  lastFetchedAt: number | null;
  setReferenceData: (partial: Partial<Omit<AcademicStoreState, 'setReferenceData' | 'reset'>>, scopeKey?: string) => void;
  reset: () => void;
}

export const useAcademicStore = create<AcademicStoreState>((set) => ({
  classes: [],
  sections: [],
  subjects: [],
  departments: [],
  sessions: [],
  scopeKey: null,
  lastFetchedAt: null,
  setReferenceData: (partial, scopeKey) =>
    set((state) => ({
      ...state,
      ...partial,
      scopeKey: scopeKey ?? state.scopeKey,
      lastFetchedAt: Date.now(),
    })),
  reset: () =>
    set({
      classes: [],
      sections: [],
      subjects: [],
      departments: [],
      sessions: [],
      scopeKey: null,
      lastFetchedAt: null,
    }),
}));

export interface SchoolStoreState {
  profile: Record<string, any> | null;
  preferences: Record<string, any> | null;
  userProfile: Record<string, any> | null;
  meContext: Record<string, any> | null;
  profileLoaded: boolean;
  preferencesLoaded: boolean;
  meLoaded: boolean;
  lastFetchedAt: number | null;
  setSchoolConfig: (profile: Record<string, any> | null, preferences?: Record<string, any> | null) => void;
  setUserProfile: (userProfile: Record<string, any> | null) => void;
  updateSchoolProfileStore: (partial: Record<string, any>) => void;
  updateSchoolPreferencesStore: (partial: Record<string, any>) => void;
  fetchSchoolProfileOnce: (force?: boolean) => Promise<Record<string, any> | null>;
  fetchSchoolPreferencesOnce: (force?: boolean) => Promise<Record<string, any> | null>;
  fetchMeOnce: (force?: boolean) => Promise<Record<string, any> | null>;
  reset: () => void;
}

let inFlightSchoolProfile: Promise<Record<string, any> | null> | null = null;
let inFlightSchoolPrefs: Promise<Record<string, any> | null> | null = null;
let inFlightMe: Promise<Record<string, any> | null> | null = null;

export const useSchoolStore = create<SchoolStoreState>((set, get) => ({
  profile: null,
  preferences: null,
  userProfile: null,
  meContext: null,
  profileLoaded: false,
  preferencesLoaded: false,
  meLoaded: false,
  lastFetchedAt: null,
  setSchoolConfig: (profile, preferences) =>
    set((state) => ({
      profile: profile ?? state.profile,
      preferences: preferences ?? state.preferences,
      profileLoaded: profile ? true : state.profileLoaded,
      preferencesLoaded: preferences ? true : state.preferencesLoaded,
      lastFetchedAt: Date.now(),
    })),
  setUserProfile: (userProfile) => set({ userProfile }),
  updateSchoolProfileStore: (partial) =>
    set((state) => ({
      profile: { ...(state.profile || {}), ...partial },
      profileLoaded: true,
      lastFetchedAt: Date.now(),
    })),
  updateSchoolPreferencesStore: (partial) =>
    set((state) => ({
      preferences: { ...(state.preferences || {}), ...partial },
      preferencesLoaded: true,
      lastFetchedAt: Date.now(),
    })),
  fetchSchoolProfileOnce: async (force = false) => {
    const s = get();
    if (!force && s.profileLoaded && s.profile) return s.profile;
    if (!force && inFlightSchoolProfile) return inFlightSchoolProfile;
    inFlightSchoolProfile = import('@/api/httpClient')
      .then(({ dedupedGet }) => dedupedGet<any>('/api/settings/school'))
      .then((res) => {
        const data = res.data?.data || res.data || null;
        set({ profile: data, profileLoaded: true, lastFetchedAt: Date.now() });
        return data;
      })
      .catch(() => get().profile)
      .finally(() => {
        inFlightSchoolProfile = null;
      });
    return inFlightSchoolProfile;
  },
  fetchSchoolPreferencesOnce: async (force = false) => {
    const s = get();
    if (!force && s.preferencesLoaded && s.preferences) return s.preferences;
    if (!force && inFlightSchoolPrefs) return inFlightSchoolPrefs;
    inFlightSchoolPrefs = import('@/api/httpClient')
      .then(({ dedupedGet }) => dedupedGet<any>('/api/settings/preferences'))
      .then((res) => {
        const data = res.data?.data || res.data || null;
        set({ preferences: data, preferencesLoaded: true, lastFetchedAt: Date.now() });
        return data;
      })
      .catch(() => get().preferences)
      .finally(() => {
        inFlightSchoolPrefs = null;
      });
    return inFlightSchoolPrefs;
  },
  fetchMeOnce: async (force = false) => {
    const s = get();
    if (!force && s.meLoaded && s.meContext) return s.meContext;
    if (!force && inFlightMe) return inFlightMe;
    inFlightMe = import('@/api/httpClient')
      .then(({ dedupedGet }) => dedupedGet<any>('/auth/me'))
      .then(async (res) => {
        const data = res.data?.data || res.data || null;
        if (data && typeof data === 'object') {
          const permissions = Array.isArray(data.permissions) ? data.permissions : [];
          const meUser = data.user || null;
          const tenant = data.tenant || null;
          const { useAppStore } = await import('./index');
          const storeState = useAppStore.getState();
          const rememberMe =
            typeof window !== 'undefined' && Boolean(localStorage.getItem('auth_token'));
          if (meUser && storeState.token) {
            storeState.setSession(
              storeState.token,
              {
                ...(storeState.user || {}),
                ...meUser,
                role: meUser.roleName || meUser.roleKey || storeState.user?.role,
                schoolName: tenant?.name || storeState.user?.schoolName,
                permissions,
              },
              rememberMe,
              { permissions },
            );
          } else if (Array.isArray(data.permissions)) {
            storeState.setPermissions(permissions, rememberMe);
          }
          if (data.activeSession?.id && !storeState.selectedSessionId) {
            storeState.setSelectedSessionId(data.activeSession.id);
            storeState.setSelectedSession(data.activeSession);
          }
        }
        set({ meContext: data, meLoaded: true, lastFetchedAt: Date.now() });
        return data;
      })
      .catch(() => get().meContext)
      .finally(() => {
        inFlightMe = null;
      });
    return inFlightMe;
  },
  reset: () => {
    inFlightSchoolProfile = null;
    inFlightSchoolPrefs = null;
    inFlightMe = null;
    set({
      profile: null,
      preferences: null,
      userProfile: null,
      meContext: null,
      profileLoaded: false,
      preferencesLoaded: false,
      meLoaded: false,
      lastFetchedAt: null,
    });
  },
}));

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationStoreState {
  items: NotificationItem[];
  unreadCount: number;
  setNotifications: (items: NotificationItem[]) => void;
  markAllRead: () => void;
  reset: () => void;
}

export const useNotificationStore = create<NotificationStoreState>((set) => ({
  items: [],
  unreadCount: 0,
  setNotifications: (items) =>
    set({
      items,
      unreadCount: items.filter((n) => !n.read).length,
    }),
  markAllRead: () =>
    set((state) => ({
      items: state.items.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    })),
  reset: () => set({ items: [], unreadCount: 0 }),
}));

/**
 * Clears all tenant/user-scoped domain stores on logout or school switch.
 */
export function resetAllDomainStores(): void {
  useEmployeeStore.getState().reset();
  useStudentStore.getState().reset();
  useFeeStore.getState().reset();
  useAttendanceStore.getState().reset();
  useAcademicStore.getState().reset();
  useSchoolStore.getState().reset();
  useNotificationStore.getState().reset();
}
