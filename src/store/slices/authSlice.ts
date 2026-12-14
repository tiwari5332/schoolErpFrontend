import { StateCreator } from 'zustand';
import { AuthSlice, AppStoreState } from '../types';
import {
  getStoredAuthToken,
  getStoredUserInfo,
  getStoredPermissions,
  getStoredMustChangePassword,
  getStoredPasswordDeadline,
  setStoredAuthToken,
  setStoredRefreshToken,
  setStoredUserInfo,
  setStoredPermissions,
  setStoredMustChangePassword,
  clearAuthSession,
} from '../../utils/authStorage';
import { resetAllDomainStores } from '../domainStores';
import { queryClient } from '../../api/queryClient';
import { invalidateHttpCache } from '../../api/httpClient';

export const createAuthSlice: StateCreator<
  AppStoreState,
  [],
  [],
  AuthSlice
> = (set, get) => ({
  token: getStoredAuthToken(),
  user: getStoredUserInfo(),
  permissions: getStoredPermissions(),
  mustChangePassword: getStoredMustChangePassword(),
  passwordChangeDeadline: getStoredPasswordDeadline(),
  isAuthenticated: Boolean(getStoredAuthToken()),

  setSession: (token, user, rememberMe = true, options) => {
    setStoredAuthToken(token, rememberMe);
    if (options?.refreshToken !== undefined) {
      setStoredRefreshToken(options.refreshToken, rememberMe);
    }

    const nextPermissions = Array.isArray(options?.permissions)
      ? options.permissions
      : Array.isArray(user?.permissions)
        ? user.permissions
        : get().permissions;

    const mergedUser = user
      ? {
          ...user,
          roleKey: user.roleKey || user.role,
          roleName: user.roleName || user.role,
          permissions: nextPermissions,
        }
      : user;

    if (mergedUser) {
      setStoredUserInfo(mergedUser, rememberMe);
    }
    setStoredPermissions(nextPermissions, rememberMe);

    const nextMustChange =
      options?.mustChangePassword !== undefined
        ? Boolean(options.mustChangePassword)
        : get().mustChangePassword;
    const nextDeadline =
      options?.passwordChangeDeadline !== undefined
        ? options.passwordChangeDeadline
        : get().passwordChangeDeadline;

    if (options?.mustChangePassword !== undefined) {
      setStoredMustChangePassword(nextMustChange, rememberMe, nextDeadline);
    }

    set({
      token,
      user: mergedUser,
      permissions: nextPermissions,
      mustChangePassword: nextMustChange,
      passwordChangeDeadline: nextDeadline,
      isAuthenticated: true,
    });
  },

  setPermissions: (permissions, rememberMe = true) => {
    const clean = Array.isArray(permissions) ? permissions.filter((p) => typeof p === 'string') : [];
    setStoredPermissions(clean, rememberMe);
    const currentUser = get().user;
    if (currentUser) {
      const updatedUser = { ...currentUser, permissions: clean };
      setStoredUserInfo(updatedUser, rememberMe);
      set({ permissions: clean, user: updatedUser });
    } else {
      set({ permissions: clean });
    }
  },

  setMustChangePassword: (mustChange, deadline = null) => {
    const rememberMe = typeof window !== 'undefined' && Boolean(localStorage.getItem('auth_token'));
    setStoredMustChangePassword(mustChange, rememberMe, deadline);
    set({
      mustChangePassword: mustChange,
      passwordChangeDeadline: mustChange ? deadline : null,
    });
  },

  updateUser: (patch) => {
    const currentUser = get().user;
    if (!currentUser) return;
    const updatedUser = { ...currentUser, ...patch };
    const rememberMe = typeof window !== 'undefined' && Boolean(localStorage.getItem('auth_token'));
    setStoredUserInfo(updatedUser, rememberMe);
    set({ user: updatedUser });
  },

  clearSession: () => {
    clearAuthSession();
    resetAllDomainStores();
    invalidateHttpCache();
    queryClient.clear();
    set({
      token: null,
      user: null,
      permissions: [],
      mustChangePassword: false,
      passwordChangeDeadline: null,
      isAuthenticated: false,
    });
  },
});
