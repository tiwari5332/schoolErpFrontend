import httpClient from '../httpClient';
import { getStoredRefreshToken } from '../../utils/authStorage';

/**
 * Login DTOs
 */
export interface LoginRequest {
  identifier: string;
  password: string;
  tenantSlug: string;
  rememberMe?: boolean;
  msisdn?: string;
  email?: string;
  deviceId?: string;
}

export interface TenantSummary {
  id: string;
  name: string;
}

export interface UserAdminInfo {
  id?: string;
  adminId?: string;
  name?: string;
  adminName?: string;
  email?: string;
  emailAddress?: string;
  phone?: string;
  msisdn?: string;
  mobileNo?: string;
  role?: string;
  roleId?: string;
  roleKey?: string;
  roleName?: string;
  tenantId?: string;
  schoolId?: string;
  schoolName?: string;
  linkedStaffId?: string | null;
  linkedStudentIds?: string[];
  isPlatformOwner?: boolean;
  permissions?: string[];
  [key: string]: any;
}

export interface LoginResponse {
  success?: boolean;
  status?: string;
  message?: string;
  token?: string;
  accessToken?: string;
  refreshToken?: string;
  authToken?: string;
  user?: UserAdminInfo;
  tenant?: Record<string, any> | null;
  permissions?: string[];
  mustChangePassword?: boolean;
  passwordChangeDeadline?: string | null;
  tempPasswordHoursRemaining?: number | null;
  result?: {
    token?: string;
    accessToken?: string;
    refreshToken?: string;
    authToken?: string;
    user?: UserAdminInfo;
    permissions?: string[];
    mustChangePassword?: boolean;
    [key: string]: any;
  } | any;
  data?: {
    token?: string;
    accessToken?: string;
    refreshToken?: string;
    authToken?: string;
    user?: UserAdminInfo;
    tenant?: Record<string, any> | null;
    permissions?: string[];
    mustChangePassword?: boolean;
    passwordChangeDeadline?: string | null;
    tempPasswordHoursRemaining?: number | null;
    [key: string]: any;
  };
  [key: string]: any;
}

/**
 * Register DTOs for School Onboarding
 */
export interface RegisterRequest {
  adminName: string;
  phone: string;
  schoolName: string;
  email: string;
  password: string;
  confirmPassword: string;
  schoolCode?: string;
  affiliationBoard?: string;
  schoolType?: string;
  schoolEmail?: string;
  schoolPhone?: string;
  website?: string;
  establishedYear?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  designation?: string;
  [key: string]: any;
}

export interface RegisterResponse {
  success?: boolean;
  message?: string;
  schoolId?: string;
  schoolName?: string;
  schoolCode?: string;
  adminId?: string;
  adminName?: string;
  email?: string;
  mobileNo?: string;
  [key: string]: any;
}

export interface ForgotPasswordRequest {
  identifier: string;
}

export interface ResetPasswordRequest {
  identifier: string;
  token: string;
  newPassword: string;
}

/**
 * Authentication Service
 * Centralizes authentication and registration endpoint calls.
 */
const TENANTS_CACHE_KEY = 'edutrio_public_tenants_cache_v1';
const TENANTS_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export const authService = {
  /**
   * Fetches public list of registered schools/tenants for school selection on login.
   * Cached in localStorage for 24 hours to avoid redundant requests.
   * Target endpoint: GET /public/tenants (under baseUrl /api/v1)
   */
  async getPublicTenants(forceRefresh = false, signal?: AbortSignal): Promise<TenantSummary[]> {
    let staleItems: TenantSummary[] = [];
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const cachedRaw = window.localStorage.getItem(TENANTS_CACHE_KEY);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (Array.isArray(parsed?.items) && parsed.items.length > 0) {
            staleItems = parsed.items;
            const age = Date.now() - Number(parsed.cachedAt || 0);
            if (!forceRefresh && age >= 0 && age < TENANTS_CACHE_TTL_MS) {
              return parsed.items;
            }
          }
        }
      } catch {
        // Ignore malformed cache
      }
    }

    try {
      const response = await httpClient.get<any>('/public/tenants', { signal });
      const raw = response.data;
      const items =
        raw?.data?.items ||
        raw?.items ||
        raw?.data ||
        raw?.result?.items ||
        raw?.result ||
        raw;

      if (Array.isArray(items)) {
        const normalized = items
          .map((item: any) => ({
            id: String(item.id || item.tenantId || ''),
            name: String(item.name || item.schoolName || item.title || ''),
          }))
          .filter((item) => item.id && item.name);

        if (normalized.length > 0 && typeof window !== 'undefined' && window.localStorage) {
          try {
            window.localStorage.setItem(
              TENANTS_CACHE_KEY,
              JSON.stringify({ items: normalized, cachedAt: Date.now() }),
            );
          } catch {
            // Ignore storage quota errors
          }
        }
        return normalized;
      }
      return staleItems;
    } catch (err: any) {
      if (!err?.isCancelled && err?.code !== 'ERR_CANCELED') {
        console.warn('[authService.getPublicTenants] GET /public/tenants error:', err?.message);
      }
      return staleItems;
    }
  },

  /**
   * Logs in an admin user using identifier/email/MSISDN and password.
   * Target endpoint: POST /auth/login (under baseUrl /api/v1)
   * Sends strictly the 4 expected contract keys: identifier, password, tenantSlug, rememberMe.
   */
  async loginAdmin(credentials: {
    identifier?: string;
    email?: string;
    msisdn?: string;
    password: string;
    tenantSlug?: string;
    rememberMe?: boolean;
    deviceId?: string;
  }): Promise<LoginResponse> {
    const identifier = String(credentials.identifier || credentials.email || credentials.msisdn || '').trim();
    const payload = {
      identifier,
      password: credentials.password,
      tenantSlug: credentials.tenantSlug || '',
      rememberMe: credentials.rememberMe ?? true,
    };

    try {
      const response = await httpClient.post<LoginResponse>('/auth/login', payload);
      return response.data;
    } catch (err: any) {
      // Fallback routes if /auth/login is not found
      if (err?.status === 404) {
        try {
          const fallbackRes = await httpClient.post<LoginResponse>('/api/auth/admin/login', payload);
          return fallbackRes.data;
        } catch {
          const fallbackRes2 = await httpClient.post<LoginResponse>('/api/admin/login', payload);
          return fallbackRes2.data;
        }
      }
      throw err;
    }
  },

  /**
   * Registers a new school & admin account.
   * Target endpoint: POST /public/schools/register (under /api/v1)
   */
  async registerAdmin(payload: RegisterRequest): Promise<RegisterResponse> {
    try {
      const response = await httpClient.post<RegisterResponse>('/public/schools/register', payload);
      return response.data;
    } catch (err: any) {
      if (err?.status === 404) {
        try {
          const fallbackRes = await httpClient.post<RegisterResponse>('/api/auth/register', payload);
          return fallbackRes.data;
        } catch (fbErr: any) {
          if (fbErr?.status === 404) {
            const fallbackRes2 = await httpClient.post<RegisterResponse>('/api/admin/register', payload);
            return fallbackRes2.data;
          }
          throw fbErr;
        }
      }
      throw err;
    }
  },

  /**
   * Request password reset instructions / OTP.
   */
  async forgotPassword(payload: ForgotPasswordRequest): Promise<{ success: boolean; message: string }> {
    try {
      const response = await httpClient.post<{ success: boolean; message: string }>('/auth/forgot-password', payload);
      return response.data;
    } catch (err: any) {
      if (err?.status === 404) {
        const fallbackRes = await httpClient.post<{ success: boolean; message: string }>('/api/auth/forgot-password', payload);
        return fallbackRes.data;
      }
      throw err;
    }
  },

  /**
   * Reset password with verification code/OTP.
   */
  async resetPassword(payload: ResetPasswordRequest): Promise<{ success: boolean; message: string }> {
    try {
      const response = await httpClient.post<{ success: boolean; message: string }>('/auth/reset-password', payload);
      return response.data;
    } catch (err: any) {
      if (err?.status === 404) {
        const fallbackRes = await httpClient.post<{ success: boolean; message: string }>('/api/auth/reset-password', payload);
        return fallbackRes.data;
      }
      throw err;
    }
  },

  // ----------------------------------------------------
  // ROLE-BASED GOOGLE AUTHENTICATOR 2FA
  // ----------------------------------------------------

  async getTwoFactorStatus(): Promise<{
    twoFactorEnabled: boolean;
    twoFactorPolicy: 'MANDATORY' | 'OPTIONAL';
    canDisable: boolean;
    twoFactorEnabledAt: string | null;
    unusedRecoveryCodesCount: number;
    hasPendingSetup: boolean;
  }> {
    const res = await httpClient.get<any>('/auth/2fa/status');
    return res.data?.data || res.data;
  },

  async startTwoFactorEnrollment(): Promise<{
    qrCodeDataUrl: string;
    manualEntryKey: string;
    issuer: string;
    accountLabel: string;
  }> {
    const res = await httpClient.post<any>('/auth/2fa/enroll/start', {});
    return res.data?.data || res.data;
  },

  async verifyTwoFactorEnrollment(otp: string): Promise<{
    enabled: boolean;
    twoFactorEnabledAt: string;
    recoveryCodes: string[];
  }> {
    const res = await httpClient.post<any>('/auth/2fa/enroll/verify', { otp });
    return res.data?.data || res.data;
  },

  async disableTwoFactor(password: string, otp: string): Promise<{ disabled: boolean }> {
    const res = await httpClient.post<any>('/auth/2fa/disable', { password, otp });
    return res.data?.data || res.data;
  },

  async resetStaffTwoFactor(password: string): Promise<{
    qrCodeDataUrl: string;
    manualEntryKey: string;
    issuer: string;
    accountLabel: string;
  }> {
    const res = await httpClient.post<any>('/auth/2fa/reset', { password });
    return res.data?.data || res.data;
  },

  async regenerateRecoveryCodes(password: string, otp: string): Promise<{ recoveryCodes: string[] }> {
    const res = await httpClient.post<any>('/auth/2fa/recovery-codes/regenerate', { password, otp });
    return res.data?.data || res.data;
  },

  async startChallengeEnrollment(challengeToken: string): Promise<{
    qrCodeDataUrl: string;
    manualEntryKey: string;
    issuer: string;
    accountLabel: string;
  }> {
    const res = await httpClient.post<any>('/auth/2fa/challenge/enroll/start', { challengeToken });
    return res.data?.data || res.data;
  },

  async verifyChallengeEnrollment(challengeToken: string, otp: string): Promise<LoginResponse & { recoveryCodes: string[] }> {
    const res = await httpClient.post<any>('/auth/2fa/challenge/enroll/verify', { challengeToken, otp });
    return res.data?.data || res.data;
  },

  async verifyChallengeOtp(challengeToken: string, otp: string): Promise<LoginResponse> {
    const res = await httpClient.post<any>('/auth/2fa/challenge/verify-otp', { challengeToken, otp });
    return res.data?.data || res.data;
  },

  async verifyChallengeRecoveryCode(challengeToken: string, recoveryCode: string): Promise<LoginResponse> {
    const res = await httpClient.post<any>('/auth/2fa/challenge/verify-recovery', { challengeToken, recoveryCode });
    return res.data?.data || res.data;
  },

  async submitRecoveryRequest(payload: {
    identifier: string;
    password: string;
    tenantSlug?: string;
    tenantId?: string;
    reason: string;
  }): Promise<{ id: string; status: string; action: string; message: string }> {
    const res = await httpClient.post<any>('/auth/2fa/recovery-requests', payload);
    return res.data?.data || res.data;
  },

  async listRecoveryRequests(): Promise<{ items: any[] }> {
    const res = await httpClient.get<any>('/auth/2fa/recovery-requests');
    return res.data?.data || res.data;
  },

  async decideRecoveryRequest(
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
    reviewNote?: string,
  ): Promise<{ id: string; status: string; message?: string }> {
    const res = await httpClient.post<any>(`/auth/2fa/recovery-requests/${encodeURIComponent(requestId)}/decision`, {
      decision,
      reviewNote,
    });
    return res.data?.data || res.data;
  },

  async getMe(signal?: AbortSignal): Promise<{
    user: UserAdminInfo;
    tenant?: Record<string, any> | null;
    permissions: string[];
    activeSession?: Record<string, any> | null;
    serverDate?: string;
    serverDateTime?: string;
  }> {
    const res = await httpClient.get<any>('/auth/me', { signal });
    const data = res.data?.data || res.data || {};
    return {
      user: data.user || {},
      tenant: data.tenant || null,
      permissions: Array.isArray(data.permissions) ? data.permissions : [],
      activeSession: data.activeSession || null,
      serverDate: data.serverDate,
      serverDateTime: data.serverDateTime,
    };
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    const res = await httpClient.post<any>('/auth/change-password', payload);
    return res.data?.data || res.data || { message: 'Password changed' };
  },

  async logout(refreshToken?: string, accessToken?: string): Promise<void> {
    const tokenToRevoke = refreshToken || getStoredRefreshToken() || undefined;
    try {
      await httpClient.post(
        '/auth/logout',
        tokenToRevoke ? { refreshToken: tokenToRevoke } : {},
        accessToken
          ? {
              headers: {
                Authorization: accessToken.startsWith('Bearer ')
                  ? accessToken
                  : `Bearer ${accessToken}`,
              },
            }
          : undefined,
      );
    } catch {
      // Best-effort revocation; client session still clears cleanly.
    }
  },
};

export default authService;
