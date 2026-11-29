const metaEnv: Record<string, any> = (typeof import.meta !== 'undefined' && (import.meta as any).env) || {};

const rawApiBase = String(metaEnv.VITE_API_BASE_URL || 'http://localhost:8080')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api\/v1$/i, '');

/**
 * Typed environment configuration accessor.
 * Single source of truth for environment variables.
 */
export const ENV = {
  IS_DEV: Boolean(metaEnv.DEV),
  IS_PROD: Boolean(metaEnv.PROD),
  MODE: String(metaEnv.MODE || 'development'),
  API_BASE_URL: rawApiBase,
  TENANT_SLUG: String(metaEnv.VITE_TENANT_SLUG || 'apex-global').trim(),
} as const;
