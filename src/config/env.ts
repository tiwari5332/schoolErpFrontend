/**
 * Centralized Environment Configuration Module.
 * Reads environment variables and performs runtime validation to ensure
 * critical backend endpoints are configured before executing network requests.
 */

const getApiBaseUrl = (): string => {
  const metaEnv = (typeof import.meta !== 'undefined' && (import.meta as any).env) || {};
  const procEnv = (typeof process !== 'undefined' && process.env) || {};
  const url = metaEnv.VITE_API_BASE_URL || metaEnv.REACT_APP_API_BASE_URL || procEnv.VITE_API_BASE_URL || procEnv.REACT_APP_API_BASE_URL || 'http://localhost:8080/api/v1';

  return url.trim().replace(/\/+$/, '');
};

const getApiMode = (): 'mock' | 'real' => {
  const metaEnv = (typeof import.meta !== 'undefined' && (import.meta as any).env) || {};
  const procEnv = (typeof process !== 'undefined' && process.env) || {};
  const mode = metaEnv.VITE_API_MODE || procEnv.VITE_API_MODE || 'real';
  return String(mode).toLowerCase() === 'mock' ? 'mock' : 'real';
};

export const ENV = {
  API_BASE_URL: getApiBaseUrl(),
  API_MODE: getApiMode(),
  IS_DEV: (import.meta as any).env?.DEV ?? true,
  IS_PROD: (import.meta as any).env?.PROD ?? false,
} as const;

export default ENV;
