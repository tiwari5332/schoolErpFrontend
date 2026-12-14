import { useCallback, useMemo } from 'react';
import useAppStore from '@/store';
import {
  getNormalizedRoleKey,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  isSuperOrPlatformAdmin,
  resolveEffectivePermissions,
} from '@/shared/utils/permissions';

export function usePermission() {
  const user = useAppStore((state) => state.user);
  const storePermissions = useAppStore((state) => state.permissions);

  const permissions = useMemo(
    () => resolveEffectivePermissions(user, storePermissions),
    [user, storePermissions],
  );

  const isSuperAdmin = useMemo(
    () => isSuperOrPlatformAdmin(user, permissions),
    [user, permissions],
  );

  const roleKey = useMemo(() => getNormalizedRoleKey(user), [user]);
  const roleName = useMemo(
    () => String(user?.roleName || user?.role || 'User'),
    [user],
  );

  const can = useCallback(
    (perm: string) => hasPermission(user, permissions, perm),
    [user, permissions],
  );

  const canAny = useCallback(
    (perms: readonly string[]) => hasAnyPermission(user, permissions, perms),
    [user, permissions],
  );

  const canAll = useCallback(
    (perms: readonly string[]) => hasAllPermissions(user, permissions, perms),
    [user, permissions],
  );

  return {
    can,
    canAny,
    canAll,
    isSuperAdmin,
    permissions,
    roleKey,
    roleName,
    user,
  };
}

export default usePermission;
