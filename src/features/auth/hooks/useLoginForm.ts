import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import authService, { TenantSummary } from '@/api/services/authService';
import {
  clearAuthSession,
  getStoredAuthToken,
  getStoredMustChangePassword,
  getStoredPermissions,
  getStoredRefreshToken,
  getStoredUserInfo,
  getRememberedCredentials,
  setRememberedCredentials,
  getRememberedTenantId,
  setRememberedTenantId,
} from '@/utils/authStorage';
import useAppStore from '@/store';
import { getApiErrorMessage } from '@/utils/errorUtils';
import { useDebounce } from '@/shared/hooks/useDebounce';
import {
  isFlutterOnlyPortalRole,
  resolvePostLoginLandingRoute,
} from '@/shared/utils/permissions';
import type { AuthChallengeState } from '../components/LoginTwoFactorStep';

export const FLUTTER_ONLY_PORTAL_ERROR =
  'Parent and Teacher portals are available exclusively on the EduPulse Flutter Mobile / PWA App. Web access is reserved for School Administration.';

function extractNormalizedAuthSession(res: any) {
  const payloadData = res?.data || res?.result || res;
  const token =
    payloadData?.accessToken ||
    payloadData?.token ||
    res?.data?.accessToken ||
    res?.accessToken ||
    res?.token ||
    res?.authToken;
  const rawUser =
    payloadData?.user ||
    res?.data?.user ||
    res?.user ||
    res?.result?.user ||
    (typeof res?.result === 'object' ? res.result : undefined);
  const tenantObj = payloadData?.tenant || res?.tenant || null;
  const permissions: string[] = Array.isArray(payloadData?.permissions)
    ? payloadData.permissions
    : Array.isArray(res?.permissions)
      ? res.permissions
      : Array.isArray(rawUser?.permissions)
        ? rawUser.permissions
        : [];
  const refreshToken = payloadData?.refreshToken || res?.refreshToken || null;
  const mustChangePassword = Boolean(
    payloadData?.mustChangePassword ?? res?.mustChangePassword,
  );
  const passwordChangeDeadline =
    payloadData?.passwordChangeDeadline || res?.passwordChangeDeadline || null;

  const userObj = rawUser
    ? {
        ...rawUser,
        roleKey: rawUser.roleKey || rawUser.role,
        roleName: rawUser.roleName || rawUser.role,
        role: rawUser.roleName || rawUser.roleKey || rawUser.role,
        schoolName: tenantObj?.name || rawUser.schoolName,
        permissions,
      }
    : rawUser;

  return {
    payloadData,
    token,
    userObj,
    permissions,
    refreshToken,
    mustChangePassword,
    passwordChangeDeadline,
  };
}

export function useLoginForm() {
  const navigate = useNavigate();
  const setSession = useAppStore((state) => state.setSession);

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [authChallenge, setAuthChallenge] = useState<AuthChallengeState | null>(null);

  // Form state including selected tenantId (empty initially if not previously remembered)
  const [formData, setFormData] = useState(() => {
    const remembered = getRememberedCredentials();
    const rememberedTenant = getRememberedTenantId();
    return {
      email: remembered.rememberMe && remembered.email ? remembered.email : '',
      password: '',
      tenantId: remembered.rememberMe && rememberedTenant ? rememberedTenant : '',
      rememberMe: remembered.rememberMe,
    };
  });

  const [errors, setErrors] = useState<{ [key: string]: string }>(() => {
    const existingToken = getStoredAuthToken();
    if (
      existingToken &&
      isFlutterOnlyPortalRole(getStoredUserInfo(), getStoredPermissions())
    ) {
      return { submit: FLUTTER_ONLY_PORTAL_ERROR };
    }
    return {};
  });

  // Tenant list & search states
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [isLoadingTenants, setIsLoadingTenants] = useState(false);
  const [tenantSearchQuery, setTenantSearchQuery] = useState('');
  const [isTenantDropdownOpen, setIsTenantDropdownOpen] = useState(false);

  // Debounced search query for tenant search input (300ms)
  const debouncedTenantSearch = useDebounce(tenantSearchQuery, 300);

  const rejectFlutterOnlyPortalLogin = useCallback(
    (refreshToken?: string | null, accessToken?: string | null) => {
      authService.logout(refreshToken || undefined, accessToken || undefined).catch(() => {});
      clearAuthSession();
      useAppStore.getState().clearSession();
      setAuthChallenge(null);
      setErrors({ submit: FLUTTER_ONLY_PORTAL_ERROR });
    },
    [],
  );

  // 1. Initial check for existing token
  useEffect(() => {
    const existingToken = getStoredAuthToken();
    if (!existingToken) return;

    const storedUser = getStoredUserInfo();
    const storedPerms = getStoredPermissions();
    if (isFlutterOnlyPortalRole(storedUser, storedPerms)) {
      const storedRefresh = getStoredRefreshToken();
      authService.logout(storedRefresh || undefined, existingToken).catch(() => {});
      clearAuthSession();
      useAppStore.getState().clearSession();
      return;
    }
    if (getStoredMustChangePassword()) {
      navigate(ROUTES.CHANGE_PASSWORD, { replace: true });
      return;
    }
    navigate(resolvePostLoginLandingRoute(storedUser, storedPerms), { replace: true });
  }, [navigate]);

  // 2. Fetch initial list of tenants on mount (no default auto-selection)
  useEffect(() => {
    const controller = new AbortController();
    const fetchTenants = async () => {
      setIsLoadingTenants(true);
      try {
        const list = await authService.getPublicTenants(false, controller.signal);
        if (!controller.signal.aborted && Array.isArray(list)) {
          setTenants(list);
        }
      } catch (e: any) {
        if (!controller.signal.aborted && !e?.isCancelled) {
          console.warn('[useLoginForm] Could not load initial public tenants:', e);
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingTenants(false);
      }
    };

    fetchTenants();
    return () => {
      controller.abort();
    };
  }, []);

  // 3. Search applied ONLY on tenant name from the initially fetched list
  const filteredTenants = useMemo(() => {
    const q = debouncedTenantSearch.toLowerCase().trim();
    if (!q) return tenants;
    return tenants.filter((t) => t.name.toLowerCase().includes(q));
  }, [tenants, debouncedTenantSearch]);

  // Currently selected tenant object
  const selectedTenant = useMemo(() => {
    if (!formData.tenantId) return null;
    return tenants.find((t) => t.id === formData.tenantId) || null;
  }, [tenants, formData.tenantId]);

  // Tenant selection handler
  const selectTenant = useCallback((tenant: TenantSummary) => {
    setFormData((prev) => ({ ...prev, tenantId: tenant.id }));
    setIsTenantDropdownOpen(false);
    setTenantSearchQuery('');
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.tenantId;
      return copy;
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: { [key: string]: string } = {};

    const identifier = formData.email.trim();
    if (!identifier) {
      newErrors.email = 'Mobile number / ID is required';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    }

    const selectedTenantId = formData.tenantId.trim();
    if (!selectedTenantId) {
      newErrors.tenantId = 'Please select a school / organization';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      setIsLoading(true);
      setErrors({});

      // Pass selected tenant's ID in tenantSlug key as required
      const loginPayLoad = {
        identifier,
        password: formData.password,
        tenantSlug: selectedTenantId,
        rememberMe: formData.rememberMe,
      };

      const response = await authService.loginAdmin(loginPayLoad);
      const {
        payloadData,
        token,
        userObj,
        permissions,
        refreshToken,
        mustChangePassword,
        passwordChangeDeadline,
      } = extractNormalizedAuthSession(response);

      if (
        (payloadData?.requiresTwoFactorSetup || payloadData?.requiresTwoFactor) &&
        payloadData?.challengeToken
      ) {
        if (isFlutterOnlyPortalRole(userObj, permissions)) {
          rejectFlutterOnlyPortalLogin(refreshToken, token);
          return;
        }
        setAuthChallenge({
          mode: payloadData?.requiresTwoFactorSetup ? 'ENROLL_REQUIRED' : 'LOGIN_OTP',
          challengeToken: payloadData.challengeToken,
          twoFactorPolicy:
            payloadData.twoFactorPolicy ||
            (payloadData?.requiresTwoFactorSetup ? 'MANDATORY' : 'OPTIONAL'),
          identifier,
          tenantSlug: selectedTenantId,
          rememberMe: formData.rememberMe,
        });
        return;
      }

      if (token) {
        if (isFlutterOnlyPortalRole(userObj, permissions)) {
          rejectFlutterOnlyPortalLogin(refreshToken, token);
          return;
        }

        setRememberedCredentials(identifier, formData.rememberMe);
        setRememberedTenantId(selectedTenantId, formData.rememberMe);

        setSession(token, userObj, formData.rememberMe, {
          permissions,
          mustChangePassword,
          passwordChangeDeadline,
          refreshToken,
        });

        if (mustChangePassword) {
          navigate(ROUTES.CHANGE_PASSWORD, { replace: true });
        } else {
          navigate(resolvePostLoginLandingRoute(userObj, permissions), { replace: true });
        }
      } else {
        const errorMsg =
          (response as any)?.error?.message ||
          response?.message ||
          (response as any)?.error ||
          'Login failed. Invalid Mobile number / MSISDN or Password.';
        setErrors({
          submit: errorMsg,
        });
      }
    } catch (err: any) {
      const displayMsg =
        err?.response?.data?.error?.message ||
        err?.error?.message ||
        getApiErrorMessage(err, 'Invalid Mobile number / MSISDN or Password');
      setErrors({
        submit: displayMsg,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const completeTwoFactorLogin = useCallback(
    (loginRes: any) => {
      const {
        token,
        userObj,
        permissions,
        refreshToken,
        mustChangePassword,
        passwordChangeDeadline,
      } = extractNormalizedAuthSession(loginRes);
      if (!token) return;

      if (isFlutterOnlyPortalRole(userObj, permissions)) {
        rejectFlutterOnlyPortalLogin(refreshToken, token);
        return;
      }

      setRememberedCredentials(formData.email.trim(), formData.rememberMe);
      setRememberedTenantId(formData.tenantId.trim(), formData.rememberMe);
      setSession(token, userObj, formData.rememberMe, {
        permissions,
        mustChangePassword,
        passwordChangeDeadline,
        refreshToken,
      });
      setAuthChallenge(null);

      if (mustChangePassword) {
        navigate(ROUTES.CHANGE_PASSWORD, { replace: true });
      } else {
        navigate(resolvePostLoginLandingRoute(userObj, permissions), { replace: true });
      }
    },
    [
      formData.email,
      formData.rememberMe,
      formData.tenantId,
      navigate,
      rejectFlutterOnlyPortalLogin,
      setSession,
    ],
  );

  return {
    authChallenge,
    setAuthChallenge,
    completeTwoFactorLogin,
    formData,
    setFormData,
    errors,
    setErrors,
    showPassword,
    setShowPassword,
    isLoading,
    handleSubmit,
    // Tenant dropdown and search bindings
    tenants,
    filteredTenants,
    selectedTenant,
    selectTenant,
    isLoadingTenants,
    tenantSearchQuery,
    setTenantSearchQuery,
    isTenantDropdownOpen,
    setIsTenantDropdownOpen,
  };
}

export default useLoginForm;
