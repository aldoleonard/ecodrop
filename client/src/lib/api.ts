import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { ApiSuccessResponse, AuthUser } from '@/types/auth';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface AuthBridge {
  getAccessToken: () => string | null;
  setSession: (user: AuthUser, accessToken: string) => void;
  clearSession: () => void;
}

let bridge: AuthBridge | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function bindAuthBridge(nextBridge: AuthBridge): void {
  bridge = nextBridge;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = bridge?.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

async function executeSingleFlightRefresh(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = axios
      .post<ApiSuccessResponse<{ user: AuthUser; accessToken: string }>>(
        `${API_BASE_URL}/auth/refresh`,
        {},
        { withCredentials: true }
      )
      .then((res) => {
        const { user, accessToken } = res.data.data;
        bridge?.setSession(user, accessToken);
        return accessToken;
      })
      .catch(() => {
        bridge?.clearSession();
        return null;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

const AUTH_BYPASS_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url ?? '';

    const shouldSkip =
      !originalRequest ||
      originalRequest._retry ||
      status !== 401 ||
      AUTH_BYPASS_PATHS.some((path) => requestUrl.includes(path));

    if (shouldSkip) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    const nextToken = await executeSingleFlightRefresh();
    if (!nextToken) {
      return Promise.reject(error);
    }

    originalRequest.headers.Authorization = `Bearer ${nextToken}`;
    return api(originalRequest);
  }
);

export function getApiErrorMessage(err: unknown, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
  if (axios.isAxiosError<{ message?: string; errors?: Array<{ message: string }> }>(err)) {
    return err.response?.data?.message || err.response?.data?.errors?.[0]?.message || fallback;
  }
  return fallback;
}
