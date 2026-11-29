import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import authService, { TenantSummary } from '@/api/services/authService';
import {
  getStoredAuthToken,
  getRememberedCredentials,
  setRememberedCredentials,
  getRememberedTenantId,
  setRememberedTenantId,
} from '@/utils/authStorage';
import useAppStore from '@/store';
import { getApiErrorMessage } from '@/utils/errorUtils';
import { useDebounce } from '@/shared/hooks/useDebounce';
import type { AuthChallengeState } from '../components/LoginTwoFactorStep';

export function useLoginForm() {
  const navigate = useNavigate();
  const setSession = useAppStore((state) => state.setSession);

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [authChallenge, setAuthChallenge] = useState<AuthChallengeState | null>(null);

  // Form state including selected tenantId (empty initially if not previously remembered)
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    tenantId: getRememberedTenantId() || '',
    rememberMe: false,
  });

  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  // Tenant list & search states
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [isLoadingTenants, setIsLoadingTenants] = useState(false);
  const [tenantSearchQuery, setTenantSearchQuery] = useState('');
  const [isTenantDropdownOpen, setIsTenantDropdownOpen] = useState(false);

  // Debounced search query for tenant search input (300ms)
  const debouncedTenantSearch = useDebounce(tenantSearchQuery, 300);

  // 1. Initial check for existing token or remembered credentials
  useEffect(() => {
    const existingToken = getStoredAuthToken();
    if (existingToken) {
      navigate(ROUTES.ADMIN_DASHBOARD, { replace: true });
      return;
    }

    const remembered = getRememberedCredentials();
    const rememberedTenant = getRememberedTenantId();

    setFormData((prev) => ({
      ...prev,
      email: remembered.rememberMe && remembered.email ? remembered.email : prev.email,
      tenantId: remembered.rememberMe && rememberedTenant ? rememberedTenant : '',
      rememberMe: remembered.rememberMe,
    }));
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

        const userObj =
          response?.data?.user ||
          response?.user ||
          response?.result?.user ||
          (typeof response?.result === 'object' ? response.result : undefined);

        setSession(token, userObj, formData.rememberMe);
        navigate(ROUTES.ADMIN_DASHBOARD, { replace: true });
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
    const token =
      loginRes?.data?.accessToken ||
      loginRes?.accessToken ||
      loginRes?.token ||
      loginRes?.authToken;
    const userObj = loginRes?.data?.user || loginRes?.user;
    if (!token) return;
    setRememberedCredentials(formData.email.trim(), formData.rememberMe);
    setRememberedTenantId(formData.tenantId.trim(), formData.rememberMe);
    setSession(token, userObj, formData.rememberMe);
    setAuthChallenge(null);
    navigate(ROUTES.ADMIN_DASHBOARD, { replace: true });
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
