export const AUTH_TOKEN_KEY = 'auth_token';
export const ALT_AUTH_TOKEN_KEY = 'authToken';
export const REFRESH_TOKEN_KEY = 'refresh_token';
export const PERMISSIONS_KEY = 'user_permissions';
export const MUST_CHANGE_PASSWORD_KEY = 'must_change_password';
export const PASSWORD_DEADLINE_KEY = 'password_change_deadline';
export const REMEMBER_ME_KEY = 'remember_me';
export const REMEMBERED_EMAIL_KEY = 'remembered_email';
export const REMEMBERED_TENANT_ID_KEY = 'remembered_tenant_id';
export const USER_INFO_KEY = 'user_info';

/**
 * Retrieves stored auth token from localStorage or sessionStorage.
 */
export const getStoredAuthToken = (): string | null => {
  try {
    return (
      localStorage.getItem(AUTH_TOKEN_KEY) ||
      localStorage.getItem(ALT_AUTH_TOKEN_KEY) ||
      sessionStorage.getItem(AUTH_TOKEN_KEY) ||
      sessionStorage.getItem(ALT_AUTH_TOKEN_KEY)
    );
  } catch (e) {
    console.warn('[authStorage] Error retrieving auth token:', e);
    return null;
  }
};

/**
 * Stores auth token depending on rememberMe preference.
 */
export const setStoredAuthToken = (token: string, rememberMe: boolean = true) => {
  try {
    if (rememberMe) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
      sessionStorage.removeItem(AUTH_TOKEN_KEY);
      sessionStorage.removeItem(ALT_AUTH_TOKEN_KEY);
    } else {
      sessionStorage.setItem(AUTH_TOKEN_KEY, token);
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(ALT_AUTH_TOKEN_KEY);
    }
  } catch (e) {
    console.warn('[authStorage] Error setting auth token:', e);
  }
};

/**
 * Retrieves stored user information.
 */
export const getStoredUserInfo = (): any | null => {
  try {
    const raw = localStorage.getItem(USER_INFO_KEY) || sessionStorage.getItem(USER_INFO_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn('[authStorage] Error retrieving user info:', e);
    return null;
  }
};

/**
 * Stores user info depending on rememberMe preference.
 */
export const setStoredUserInfo = (user: any, rememberMe: boolean = true) => {
  try {
    const str = JSON.stringify(user);
    if (rememberMe) {
      localStorage.setItem(USER_INFO_KEY, str);
      sessionStorage.removeItem(USER_INFO_KEY);
    } else {
      sessionStorage.setItem(USER_INFO_KEY, str);
      localStorage.removeItem(USER_INFO_KEY);
    }
  } catch (e) {
    console.warn('[authStorage] Error setting user info:', e);
  }
};

/**
 * Retrieves remembered credentials if rememberMe flag is set to true.
 */
export const getRememberedCredentials = (): { email: string; rememberMe: boolean } => {
  try {
    const isRemembered = localStorage.getItem(REMEMBER_ME_KEY) === 'true';
    const email = localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
    return {
      email: isRemembered ? email : '',
      rememberMe: isRemembered
    };
  } catch {
    return { email: '', rememberMe: false };
  }
};

/**
 * Persists or clears remembered credentials.
 */
export const setRememberedCredentials = (email: string, rememberMe: boolean) => {
  try {
    if (rememberMe) {
      localStorage.setItem(REMEMBER_ME_KEY, 'true');
      localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
    } else {
      localStorage.removeItem(REMEMBER_ME_KEY);
      localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    }
  } catch (e) {
    console.warn('[authStorage] Error setting remembered credentials:', e);
  }
};

/**
 * Retrieves remembered tenant ID if present.
 */
export const getRememberedTenantId = (): string => {
  try {
    return localStorage.getItem(REMEMBERED_TENANT_ID_KEY) || '';
  } catch {
    return '';
  }
};

/**
 * Persists or clears remembered tenant ID.
 */
export const setRememberedTenantId = (tenantId: string, rememberMe: boolean = true) => {
  try {
    if (rememberMe && tenantId) {
      localStorage.setItem(REMEMBERED_TENANT_ID_KEY, tenantId);
    } else {
      localStorage.removeItem(REMEMBERED_TENANT_ID_KEY);
    }
  } catch (e) {
    console.warn('[authStorage] Error setting remembered tenant ID:', e);
  }
};

export const getStoredRefreshToken = (): string | null => {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY) || sessionStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setStoredRefreshToken = (token: string | null, rememberMe: boolean = true) => {
  try {
    if (!token) {
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      sessionStorage.removeItem(REFRESH_TOKEN_KEY);
      return;
    }
    if (rememberMe) {
      localStorage.setItem(REFRESH_TOKEN_KEY, token);
      sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    } else {
      sessionStorage.setItem(REFRESH_TOKEN_KEY, token);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    }
  } catch (e) {
    console.warn('[authStorage] Error setting refresh token:', e);
  }
};

export const getStoredPermissions = (): string[] => {
  try {
    const raw = localStorage.getItem(PERMISSIONS_KEY) || sessionStorage.getItem(PERMISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((p) => typeof p === 'string') : [];
  } catch {
    return [];
  }
};

export const setStoredPermissions = (permissions: string[], rememberMe: boolean = true) => {
  try {
    const clean = Array.isArray(permissions) ? permissions.filter((p) => typeof p === 'string') : [];
    const str = JSON.stringify(clean);
    if (rememberMe) {
      localStorage.setItem(PERMISSIONS_KEY, str);
      sessionStorage.removeItem(PERMISSIONS_KEY);
    } else {
      sessionStorage.setItem(PERMISSIONS_KEY, str);
      localStorage.removeItem(PERMISSIONS_KEY);
    }
  } catch (e) {
    console.warn('[authStorage] Error setting permissions:', e);
  }
};

export const getStoredMustChangePassword = (): boolean => {
  try {
    return (
      localStorage.getItem(MUST_CHANGE_PASSWORD_KEY) === 'true' ||
      sessionStorage.getItem(MUST_CHANGE_PASSWORD_KEY) === 'true'
    );
  } catch {
    return false;
  }
};

export const getStoredPasswordDeadline = (): string | null => {
  try {
    return localStorage.getItem(PASSWORD_DEADLINE_KEY) || sessionStorage.getItem(PASSWORD_DEADLINE_KEY);
  } catch {
    return null;
  }
};

export const setStoredMustChangePassword = (
  val: boolean,
  rememberMe: boolean = true,
  deadline?: string | null,
) => {
  try {
    if (!val) {
      localStorage.removeItem(MUST_CHANGE_PASSWORD_KEY);
      sessionStorage.removeItem(MUST_CHANGE_PASSWORD_KEY);
      localStorage.removeItem(PASSWORD_DEADLINE_KEY);
      sessionStorage.removeItem(PASSWORD_DEADLINE_KEY);
      return;
    }
    if (rememberMe) {
      localStorage.setItem(MUST_CHANGE_PASSWORD_KEY, 'true');
      sessionStorage.removeItem(MUST_CHANGE_PASSWORD_KEY);
      if (deadline) localStorage.setItem(PASSWORD_DEADLINE_KEY, deadline);
    } else {
      sessionStorage.setItem(MUST_CHANGE_PASSWORD_KEY, 'true');
      localStorage.removeItem(MUST_CHANGE_PASSWORD_KEY);
      if (deadline) sessionStorage.setItem(PASSWORD_DEADLINE_KEY, deadline);
    }
  } catch (e) {
    console.warn('[authStorage] Error setting mustChangePassword flag:', e);
  }
};

/**
 * Clears session data (tokens & user info) on logout.
 * Note: Preserves remembered credentials (email & remember_me flag) so prefill works on subsequent logins.
 */
export const clearAuthSession = () => {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(ALT_AUTH_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_INFO_KEY);
    localStorage.removeItem(PERMISSIONS_KEY);
    localStorage.removeItem(MUST_CHANGE_PASSWORD_KEY);
    localStorage.removeItem(PASSWORD_DEADLINE_KEY);
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(ALT_AUTH_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    sessionStorage.removeItem(USER_INFO_KEY);
    sessionStorage.removeItem(PERMISSIONS_KEY);
    sessionStorage.removeItem(MUST_CHANGE_PASSWORD_KEY);
    sessionStorage.removeItem(PASSWORD_DEADLINE_KEY);
  } catch (e) {
    console.warn('[authStorage] Error clearing auth session:', e);
  }
};
