/**
 * Centralized Environment Configuration Module.
 * Reads environment variables and resolves safe local vs Vercel production defaults.
 */

export const LOCAL_API_BASE_URL = 'http://localhost:8080';
export const PRODUCTION_API_BASE_URL = 'https://webbackendschoolerp.vercel.app';

function isLocalBrowserHost(hostname?: string): boolean {
  const normalized = (hostname || '').trim().toLowerCase();
  return (
    !normalized ||
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '::1' ||
    normalized === '0.0.0.0'
  );
}

export function resolveApiBaseUrl(options?: {
  explicitUrl?: string;
  isProd?: boolean;
  browserHostname?: string;
}): string {
  const explicit = (options?.explicitUrl || '').trim();
  const browserHostname =
    options?.browserHostname !== undefined
      ? options.browserHostname
      : typeof window !== 'undefined' && window.location
        ? window.location.hostname
        : '';

  let url = explicit;
  if (!url) {
    const isHostedRemote = Boolean(browserHostname && !isLocalBrowserHost(browserHostname));
    url = isHostedRemote || options?.isProd ? PRODUCTION_API_BASE_URL : LOCAL_API_BASE_URL;
  }

  return url.trim().replace(/\/+$/, '').replace(/\/api\/v1$/i, '');
}

const getApiBaseUrl = (): string => {
  const metaEnv = (typeof import.meta !== 'undefined' && (import.meta as any).env) || {};
  const procEnv = (typeof process !== 'undefined' && process.env) || {};
  const explicitUrl =
    metaEnv.VITE_API_BASE_URL ||
    metaEnv.REACT_APP_API_BASE_URL ||
    procEnv.VITE_API_BASE_URL ||
    procEnv.REACT_APP_API_BASE_URL ||
    '';

  return resolveApiBaseUrl({
    explicitUrl,
    isProd: Boolean(metaEnv.PROD),
  });
};

const getTenantSlug = (): string => {
  const metaEnv = (typeof import.meta !== 'undefined' && (import.meta as any).env) || {};
  const procEnv = (typeof process !== 'undefined' && process.env) || {};
  return String(
    metaEnv.VITE_TENANT_SLUG ||
    procEnv.VITE_TENANT_SLUG ||
    'apex-global'
  ).trim();
};

const getApiMode = (): 'mock' | 'real' => {
  const metaEnv = (typeof import.meta !== 'undefined' && (import.meta as any).env) || {};
  const procEnv = (typeof process !== 'undefined' && process.env) || {};
  const mode = metaEnv.VITE_API_MODE || procEnv.VITE_API_MODE || 'real';
  return String(mode).toLowerCase() === 'mock' ? 'mock' : 'real';
};

export const ENV = {
  API_BASE_URL: getApiBaseUrl(),
  TENANT_SLUG: getTenantSlug(),
  API_MODE: getApiMode(),
  IS_DEV: (import.meta as any).env?.DEV ?? true,
  IS_PROD: (import.meta as any).env?.PROD ?? false,
} as const;

export default ENV;
