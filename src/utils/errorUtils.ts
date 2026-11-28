/**
 * Centralized API Error Extractor
 * Aligns with backend error response specification:
 * {
 *   "success": false,
 *   "error": {
 *     "code": "DUPLICATE_ENTRY",
 *     "message": "A user with this email already exists"
 *   },
 *   "requestId": "req-2a"
 * }
 */

export interface ApiErrorResponse {
  success?: boolean;
  error?: {
    code?: string;
    message?: string;
  } | string;
  message?: string;
  requestId?: string;
}

/**
 * Extracts the user-facing error message from any API error or response.
 * Specifically checks `response?.error?.message`, `response?.data?.error?.message`,
 * and normalized error representations.
 */
export function getApiErrorMessage(
  error: any,
  fallbackMessage = 'An unexpected error occurred. Please try again.'
): string {
  if (!error) return fallbackMessage;

  // 1. Direct object matching backend error contract: response?.error?.message
  if (error?.error && typeof error.error === 'object' && error.error.message) {
    return String(error.error.message);
  }

  // 2. Axios response data: error.response?.data?.error?.message
  const responseData = error?.response?.data || error?.responseData || error?.data;
  if (responseData && typeof responseData === 'object') {
    if (responseData.error && typeof responseData.error === 'object' && responseData.error.message) {
      return String(responseData.error.message);
    }
    if (typeof responseData.error === 'string') {
      return responseData.error;
    }
    if (typeof responseData.message === 'string') {
      return responseData.message;
    }
  }

  // 3. String error on error.error
  if (typeof error?.error === 'string') {
    return error.error;
  }

  // 4. Enhanced Error message (populated by httpClient response interceptor)
  if (error?.message && typeof error.message === 'string' && error.message !== '[object Object]') {
    return error.message;
  }

  return fallbackMessage;
}

export default getApiErrorMessage;

