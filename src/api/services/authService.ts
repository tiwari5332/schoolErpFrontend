import httpClient from '../httpClient';
import { ENV } from '../../config/env';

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
  msisdn?: string;
  mobileNo?: string;
  role?: string;
  schoolId?: string;
  schoolName?: string;
  [key: string]: any;
}

export interface LoginResponse {
  success?: boolean;
  status?: string;
  message?: string;
  token?: string;
  accessToken?: string;
  authToken?: string;
  user?: UserAdminInfo;
  result?: {
    token?: string;
    accessToken?: string;
    authToken?: string;
    user?: UserAdminInfo;
    [key: string]: any;
  } | any;
  data?: {
    token?: string;
    accessToken?: string;
    authToken?: string;
    user?: UserAdminInfo;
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
export const authService = {
  /**
   * Fetches public list of registered schools/tenants for school selection on login.
   * Target endpoint: GET /public/tenants (under baseUrl /api/v1)
   */
  async getPublicTenants(): Promise<TenantSummary[]> {
    try {
      const response = await httpClient.get<any>('/public/tenants');
      const raw = response.data;
      const items =
        raw?.data?.items ||
        raw?.items ||
        raw?.data ||
        raw?.result?.items ||
        raw?.result ||
        raw;

      if (Array.isArray(items)) {
        return items
          .map((item: any) => ({
            id: String(item.id || item.tenantId || ''),
            name: String(item.name || item.schoolName || item.title || ''),
          }))
          .filter((item) => item.id && item.name);
      }
      return [];
    } catch (err: any) {
      console.warn('[authService.getPublicTenants] GET /public/tenants error:', err?.message);
      return [];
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
};

export default authService;
