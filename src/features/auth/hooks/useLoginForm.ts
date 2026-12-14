import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import authService, { TenantSummary } from '@/api/services/authService';
import {
  getStoredAuthToken,
  getStoredMustChangePassword,
  getStoredPermissions,
  getStoredUserInfo,
  getRememberedCredentials,
  setRememberedCredentials,
  getRememberedTenantId,
  setRememberedTenantId,
} from '@/utils/authStorage';
import useAppStore from '@/store';
import { getApiErrorMessage } from '@/utils/errorUtils';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { resolvePostLoginLandingRoute } from '@/shared/utils/permissions';
import type { AuthChallengeState } from '../components/LoginTwoFactorStep';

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

  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  // Tenant list & search states
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [isLoadingTenants, setIsLoadingTenants] = useState(false);
  const [tenantSearchQuery, setTenantSearchQuery] = useState('');
  const [isTenantDropdownOpen, setIsTenantDropdownOpen] = useState(false);

  // Debounced search query for tenant search input (300ms)
  const debouncedTenantSearch = useDebounce(tenantSearchQuery, 300);

  // 1. Initial check for existing token
  useEffect(() => {
    const existingToken = getStoredAuthToken();
    if (existingToken) {
      if (getStoredMustChangePassword()) {
        navigate(ROUTES.CHANGE_PASSWORD, { replace: true });
        return;
      }
      const storedUser = getStoredUserInfo();
      const storedPerms = getStoredPermissions();
      navigate(resolvePostLoginLandingRoute(storedUser, storedPerms), { replace: true });
    }
  }, [navigate]);

  // 2. Fetch initial list of tenants on mount (no default auto-selection)
  useEffect(() => {
    let isMounted = true;
    const fetchTenants = async () => {
      setIsLoadingTenants(true);
      try {
        const list = await authService.getPublicTenants();
        if (isMounted && Array.isArray(list)) {
          setTenants(list);
        }
      } catch (e) {
        console.warn('[useLoginForm] Could not load initial public tenants:', e);
      } finally {
        if (isMounted) setIsLoadingTenants(false);
      }
    };

    fetchTenants();
    return () => {
      isMounted = false;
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
  const selectTenant = (tenant: TenantSummary) => {
    setFormData((prev) => ({ ...prev, tenantId: tenant.id }));
    setIsTenantDropdownOpen(false);
    setTenantSearchQuery('');
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.tenantId;
      return copy;
    });
  };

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
      const payloadData = response?.data || response?.result || response;

      if (payloadData?.requiresTwoFactorSetup && payloadData?.challengeToken) {
        setAuthChallenge({
          mode: 'ENROLL_REQUIRED',
          challengeToken: payloadData.challengeToken,
          twoFactorPolicy: payloadData.twoFactorPolicy || 'MANDATORY',
          identifier,
          tenantSlug: selectedTenantId,
          rememberMe: formData.rememberMe,
        });
        return;
      }

      if (payloadData?.requiresTwoFactor && payloadData?.challengeToken) {
        setAuthChallenge({
          mode: 'LOGIN_OTP',
          challengeToken: payloadData.challengeToken,
          twoFactorPolicy: payloadData.twoFactorPolicy || 'OPTIONAL',
          identifier,
          tenantSlug: selectedTenantId,
          rememberMe: formData.rememberMe,
        });
        return;
      }

      const token =
        response?.data?.accessToken ||
        response?.accessToken ||
        response?.token ||
        response?.authToken ||
        response?.result?.accessToken ||
        response?.result?.token;

      if (token) {
        setRememberedCredentials(identifier, formData.rememberMe);
        setRememberedTenantId(selectedTenantId, formData.rememberMe);

        const rawUser =
          payloadData?.user ||
          response?.data?.user ||
          response?.user ||
          response?.result?.user ||
          (typeof response?.result === 'object' ? response.result : undefined);
        const tenantObj = payloadData?.tenant || response?.tenant || null;
        const permissions = Array.isArray(payloadData?.permissions)
          ? payloadData.permissions
          : Array.isArray(response?.permissions)
            ? response.permissions
            : Array.isArray(rawUser?.permissions)
              ? rawUser.permissions
              : [];
        const refreshToken = payloadData?.refreshToken || response?.refreshToken || null;
        const mustChangePassword = Boolean(
          payloadData?.mustChangePassword ?? response?.mustChangePassword,
        );
        const passwordChangeDeadline =
          payloadData?.passwordChangeDeadline || response?.passwordChangeDeadline || null;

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

  const completeTwoFactorLogin = (loginRes: any) => {
    const payloadData = loginRes?.data || loginRes?.result || loginRes;
    const token =
      payloadData?.accessToken ||
      payloadData?.token ||
      loginRes?.data?.accessToken ||
      loginRes?.accessToken ||
      loginRes?.token ||
      loginRes?.authToken;
    const rawUser = payloadData?.user || loginRes?.data?.user || loginRes?.user;
    if (!token) return;
    const tenantObj = payloadData?.tenant || loginRes?.tenant || null;
    const permissions = Array.isArray(payloadData?.permissions)
      ? payloadData.permissions
      : Array.isArray(rawUser?.permissions)
        ? rawUser.permissions
        : [];
    const refreshToken = payloadData?.refreshToken || loginRes?.refreshToken || null;
    const mustChangePassword = Boolean(
      payloadData?.mustChangePassword ?? loginRes?.mustChangePassword,
    );
    const passwordChangeDeadline = payloadData?.passwordChangeDeadline || null;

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
  };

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
