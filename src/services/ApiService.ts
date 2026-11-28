import httpClient from '../api/httpClient';
import { AxiosRequestConfig } from 'axios';

function unwrap<T>(payload: any): T {
  if (payload && typeof payload === 'object' && payload.success === false && payload.error) {
    const errorMsg =
      typeof payload.error === 'object' && payload.error.message
        ? payload.error.message
        : String(payload.error);
    const err = new Error(errorMsg);
    (err as any).error = payload.error;
    (err as any).code = payload.error?.code;
    (err as any).responseData = payload;
    throw err;
  }
  if (payload && typeof payload === 'object' && 'data' in payload && (payload.success !== undefined || payload.status !== undefined)) {
    return payload.data as T;
  }
  return payload as T;
}

/**
 * Generic ApiService wrapper delegating to the centralized httpClient.
 */
const ApiService = {
  get: async <T>(url: string, params = {}, config: AxiosRequestConfig = {}): Promise<T> => {
    const res = await httpClient.get<any>(url, { params, ...config });
    return unwrap<T>(res.data);
  },
  post: async <T>(url: string, data?: any, config: AxiosRequestConfig = {}): Promise<T> => {
    const res = await httpClient.post<any>(url, data, config);
    return unwrap<T>(res.data);
  },
  put: async <T>(url: string, data?: any, config: AxiosRequestConfig = {}): Promise<T> => {
    const res = await httpClient.put<any>(url, data, config);
    return unwrap<T>(res.data);
  },
  patch: async <T>(url: string, data?: any, config: AxiosRequestConfig = {}): Promise<T> => {
    const res = await httpClient.patch<any>(url, data, config);
    return unwrap<T>(res.data);
  },
  delete: async <T>(url: string, config: AxiosRequestConfig = {}): Promise<T> => {
    const res = await httpClient.delete<any>(url, config);
    return unwrap<T>(res.data);
  },
};

export const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default ApiService;
