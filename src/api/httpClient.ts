import axios, { AxiosInstance, AxiosResponse, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { ENV } from '../config/env';
import useAppStore from '../store';
import {
  getStoredAuthToken,
  getStoredRefreshToken,
  setStoredAuthToken,
  setStoredRefreshToken,
  clearAuthSession,
  AUTH_TOKEN_KEY,
} from '../utils/authStorage';

export { AUTH_TOKEN_KEY };

let refreshPromise: Promise<string | null> | null = null;

async function attemptSingleFlightRefresh(baseURL: string): Promise<string | null> {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return null;
  if (refreshPromise) return refreshPromise;

  refreshPromise = axios
    .post<any>(
      `${baseURL.replace(/\/+$/, '')}/auth/refresh`,
      { refreshToken },
      { headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, timeout: 10000 },
    )
    .then((res) => {
      const payload = res.data?.data || res.data || {};
      const newAccess = payload.accessToken || payload.token;
      const newRefresh = payload.refreshToken;
      if (!newAccess) return null;
      const rememberMe = typeof window !== 'undefined' && Boolean(localStorage.getItem(AUTH_TOKEN_KEY));
      setStoredAuthToken(newAccess, rememberMe);
      if (newRefresh) setStoredRefreshToken(newRefresh, rememberMe);
      const store = useAppStore.getState();
      if (store.user) {
        store.setSession(newAccess, store.user, rememberMe, { refreshToken: newRefresh });
      }
      return String(newAccess);
    })
    .catch(() => null)
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

export const httpClient: AxiosInstance = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

/**
 * Request Interceptor:
 * Automatically attaches Authorization header and X-Session-Id header.
 */
httpClient.interceptors.request.use(
  (config) => {
    try {
      const token = getStoredAuthToken();
      if (token && !config.headers.get('Authorization')) {
        config.headers.set('Authorization', token.startsWith('Bearer ') ? token : `Bearer ${token}`);
      }

      // Attach selected academic session ID for session-scoped data isolation
      const selectedSessionId = useAppStore.getState().selectedSessionId;
      if (selectedSessionId) {
        config.headers.set('X-Session-Id', selectedSessionId);
      }

      // Attach tenant slug header for multi-tenant backend resolution
      if (ENV.TENANT_SLUG) {
        config.headers.set('x-tenant-slug', ENV.TENANT_SLUG);
      }

      // Normalize URL so every relative request hits <origin>/api/v1/<path> without duplicate prefixes
      if (config.url && !/^https?:\/\//i.test(config.url)) {
        let normalizedUrl = config.url.startsWith('/') ? config.url : `/${config.url}`;
        if (normalizedUrl.startsWith('/api/v1/')) {
          normalizedUrl = normalizedUrl.slice('/api/v1'.length);
        } else if (normalizedUrl === '/api/v1') {
          normalizedUrl = '/';
        } else if (normalizedUrl.startsWith('/api/')) {
          normalizedUrl = normalizedUrl.slice('/api'.length);
        }

        const base = (config.baseURL || ENV.API_BASE_URL || '').replace(/\/+$/, '');
        config.url = base.endsWith('/api/v1') ? normalizedUrl : `/api/v1${normalizedUrl}`;
      }
    } catch (e) {
      console.warn('[httpClient] Error accessing storage for request headers', e);
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error)
);

/**
 * Response Interceptor:
 * Handles responses and normalizes error messages across network, timeout, 4xx, and 5xx errors.
 * Strictly extracts backend error envelope:
 * {
 *   "success": false,
 *   "error": { "code": "DUPLICATE_ENTRY", "message": "A user with this email already exists" },
 *   "requestId": "req-2a"
 * }
 */
httpClient.interceptors.response.use(
  (response: AxiosResponse) => {
    // Check if a 200 OK response indicates application-level error
    if (
      response.data &&
      typeof response.data === 'object' &&
      response.data.success === false &&
      response.data.error
    ) {
      const errorMsg =
        typeof response.data.error === 'object'
          ? response.data.error.message || response.data.error.code || 'Request failed'
          : String(response.data.error);

      const appError = new Error(errorMsg);
      (appError as any).status = response.status;
      (appError as any).response = response;
      (appError as any).responseData = response.data;
      (appError as any).error = response.data.error;
      (appError as any).code = response.data.error?.code;
      return Promise.reject(appError);
    }
    return response;
  },
  async (error: AxiosError<{ success?: boolean; error?: { code?: string; message?: string } | string; message?: string; [key: string]: any }>) => {
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      const cancelErr = new Error('Request cancelled');
      (cancelErr as any).isCancelled = true;
      (cancelErr as any).code = 'ERR_CANCELED';
      return Promise.reject(cancelErr);
    }

    let errorMessage = 'An unexpected error occurred. Please try again.';

    if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
      errorMessage = 'Connection timed out. Please check your network and try again.';
    } else if (error.response) {
      const status = error.response.status;
      const data = error.response.data;
      const origConfig = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
      const reqUrl = String(origConfig?.url || '');

      // Extract error message per backend API contract (response?.error?.message)
      if (data && typeof Blob !== 'undefined' && data instanceof Blob) {
        if (data.type?.includes('json') || data.size <= 16384) {
          try {
            const rawText = await data.text();
            const parsed = JSON.parse(rawText);
            if (parsed && typeof parsed === 'object') {
              (error.response as any).data = parsed;
              if (parsed.error && typeof parsed.error === 'object' && parsed.error.message) {
                errorMessage = String(parsed.error.message);
              } else if (typeof parsed.error === 'string') {
                errorMessage = parsed.error;
              } else if (typeof parsed.message === 'string') {
                errorMessage = parsed.message;
              }
            }
          } catch {
            // Leave generic error message if Blob is binary/non-JSON
          }
        }
      } else if (data && typeof data === 'object') {
        if (data.error && typeof data.error === 'object' && data.error.message) {
          errorMessage = String(data.error.message);
        } else if (typeof data.error === 'string') {
          errorMessage = data.error;
        } else if (typeof data.message === 'string') {
          errorMessage = data.message;
        }
      }

      // Check if current page is an auth route (login/signup)
      const isAuthRoute =
        typeof window !== 'undefined' &&
        (window.location.pathname === '/' ||
          window.location.pathname.includes('/login') ||
          window.location.pathname.includes('/signup') ||
          window.location.pathname.includes('/forgot-password') ||
          window.location.pathname.includes('/reset-password'));

      const isAuthEndpoint =
        reqUrl.includes('/auth/login') ||
        reqUrl.includes('/auth/refresh') ||
        reqUrl.includes('/auth/logout') ||
        reqUrl.includes('/auth/2fa/challenge') ||
        reqUrl.includes('/public/');

      // Attempt single-flight refresh on 401 before clearing session; never auto-logout on 403
      if (status === 401 && !isAuthRoute && !isAuthEndpoint) {
        if (origConfig && !origConfig._retry) {
          origConfig._retry = true;
          const refreshedAccess = await attemptSingleFlightRefresh(origConfig.baseURL || ENV.API_BASE_URL);
          if (refreshedAccess) {
            origConfig.headers.set('Authorization', `Bearer ${refreshedAccess}`);
            return httpClient(origConfig);
          }
        }

        console.warn('[httpClient] Received 401 and token refresh unavailable/failed. Logging out.');
        try {
          useAppStore.getState().clearSession();
          clearAuthSession();
          inFlightGetMap.clear();
          responseCacheMap.clear();
        } catch (e) {
          console.warn('[httpClient] Error clearing auth session on 401', e);
        }

        errorMessage = 'Session expired or unauthorized. Logging out...';

        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      } else if (status === 403 && errorMessage === 'An unexpected error occurred. Please try again.') {
        errorMessage = 'You do not have permission to perform this action.';
      } else if (status === 404 && errorMessage === 'An unexpected error occurred. Please try again.') {
        errorMessage = 'Requested resource or API endpoint was not found.';
      } else if (status >= 500 && errorMessage === 'An unexpected error occurred. Please try again.') {
        errorMessage = 'Server error encountered. Please try again later.';
      }
    } else if (error.request) {
      errorMessage = 'Network failure. Unable to reach the server. Please check your connection.';
    }

    const enhancedError = new Error(errorMessage);
    (enhancedError as any).originalError = error;
    (enhancedError as any).status = error.response?.status;
    (enhancedError as any).response = error.response;
    (enhancedError as any).responseData = error.response?.data;
    (enhancedError as any).error = (error.response?.data as any)?.error;
    (enhancedError as any).code = (error.response?.data as any)?.error?.code;

    return Promise.reject(enhancedError);
  }
);

const MAX_CACHE_ENTRIES = 100;
const inFlightGetMap = new Map<string, Promise<AxiosResponse<any>>>();
const responseCacheMap = new Map<string, { response: AxiosResponse<any>; expiresAt: number }>();

function pruneHttpCache(): void {
  const now = Date.now();
  for (const [k, entry] of responseCacheMap.entries()) {
    if (entry.expiresAt <= now) {
      responseCacheMap.delete(k);
    }
  }
  while (responseCacheMap.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCacheMap.keys().next().value;
    if (!oldestKey) break;
    responseCacheMap.delete(oldestKey);
  }
}

function buildGetCacheKey(url: string, params?: any): string {
  const s = useAppStore.getState();
  const tenant = s.user?.schoolId || s.user?.tenantId || ENV.TENANT_SLUG || 'default';
  const session = s.selectedSessionId || 'current';
  return `${tenant}:${session}:${url}:${JSON.stringify(params || {})}`;
}

export function invalidateHttpCache(urlSubstring?: string): void {
  if (!urlSubstring) {
    responseCacheMap.clear();
    return;
  }
  for (const key of responseCacheMap.keys()) {
    if (key.includes(urlSubstring)) {
      responseCacheMap.delete(key);
    }
  }
}

export function isCancelledError(err: any): boolean {
  return Boolean(err?.isCancelled || err?.code === 'ERR_CANCELED' || axios.isCancel(err));
}

export function dedupedGet<T = any>(
  url: string,
  config?: import('axios').AxiosRequestConfig,
): Promise<AxiosResponse<T>> {
  if (config?.signal) {
    return httpClient.get<T>(url, config);
  }
  const key = buildGetCacheKey(url, config?.params);
  const existing = inFlightGetMap.get(key);
  if (existing) return existing as Promise<AxiosResponse<T>>;

  const req = httpClient.get<T>(url, config).finally(() => {
    inFlightGetMap.delete(key);
  });
  inFlightGetMap.set(key, req);
  return req;
}

export async function cachedGet<T = any>(
  url: string,
  options: {
    params?: any;
    ttlMs?: number;
    forceRefresh?: boolean;
    signal?: AbortSignal;
  } = {},
): Promise<AxiosResponse<T>> {
  const { params, ttlMs = 60_000, forceRefresh = false, signal } = options;
  if (signal) {
    return httpClient.get<T>(url, { params, signal });
  }
  const key = buildGetCacheKey(url, params);
  if (!forceRefresh && ttlMs > 0) {
    const hit = responseCacheMap.get(key);
    if (hit && hit.expiresAt > Date.now()) {
      return hit.response as AxiosResponse<T>;
    }
  }
  const res = await dedupedGet<T>(url, { params });
  if (ttlMs > 0) {
    pruneHttpCache();
    responseCacheMap.set(key, { response: res, expiresAt: Date.now() + ttlMs });
  }
  return res;
}

/**
 * Multipart file upload with real Axios onUploadProgress and AbortSignal support.
 */
export function uploadWithProgress<T = any>(
  url: string,
  formData: FormData,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal,
): Promise<AxiosResponse<T>> {
  return httpClient.post<T>(url, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    signal,
    onUploadProgress: (evt) => {
      if (evt.total && evt.total > 0 && onProgress) {
        onProgress(Math.round((evt.loaded * 100) / evt.total));
      }
    },
  });
}

export default httpClient;
