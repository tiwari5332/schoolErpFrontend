export interface UIState {
  searchQuery: string;
  selectedGrade: string;
  isAddModalOpen: boolean;
  isEditModalOpen: boolean;
  activeTab: string;
  themeMode: 'light' | 'dark' | 'system';
}

export interface UIActions {
  setSearchQuery: (query: string) => void;
  setSelectedGrade: (grade: string) => void;
  setAddModalOpen: (isOpen: boolean) => void;
  setEditModalOpen: (isOpen: boolean) => void;
  setActiveTab: (tab: string) => void;
  setThemeMode: (mode: 'light' | 'dark' | 'system') => void;
  resetFilters: () => void;
}

export type UISlice = UIState & UIActions;

export interface AuthSession {
  token: string | null;
  user: {
    id?: string;
    name?: string;
    email?: string;
    role?: string;
    roleId?: string;
    roleKey?: string;
    roleName?: string;
    isPlatformOwner?: boolean;
    linkedStaffId?: string | null;
    permissions?: string[];
    [key: string]: any;
  } | null;
  permissions: string[];
  mustChangePassword: boolean;
  passwordChangeDeadline?: string | null;
  isAuthenticated: boolean;
}

export interface SetSessionOptions {
  permissions?: string[];
  mustChangePassword?: boolean;
  passwordChangeDeadline?: string | null;
  refreshToken?: string | null;
}

export interface AuthActions {
  setSession: (
    token: string,
    user: AuthSession['user'],
    rememberMe?: boolean,
    options?: SetSessionOptions,
  ) => void;
  setPermissions: (permissions: string[], rememberMe?: boolean) => void;
  setMustChangePassword: (mustChange: boolean, deadline?: string | null) => void;
  updateUser: (patch: Partial<NonNullable<AuthSession['user']>>) => void;
  clearSession: () => void;
}

export type AuthSlice = AuthSession & AuthActions;

export type { SessionSlice, SessionState, SessionActions } from './slices/sessionSlice';
import type { SessionSlice } from './slices/sessionSlice';

export type AppStoreState = UISlice & AuthSlice & SessionSlice;
