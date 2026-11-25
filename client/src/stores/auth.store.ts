import { create } from 'zustand';
import { api, bindAuthBridge } from '@/lib/api';
import { ApiSuccessResponse, AuthUser, Role } from '@/types/auth';

interface LoginPayload {
  email: string;
  password: string;
}

interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isInitialized: boolean;
  setSession: (user: AuthUser, accessToken: string) => void;
  setUser: (user: AuthUser) => void;
  clearSession: () => void;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  refreshSession: () => Promise<boolean>;
  logout: () => Promise<void>;
}

export function getHomePathForRole(role: Role): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/analytics';
    case 'COLLECTOR':
      return '/collector/manifest';
    default:
      return '/dashboard';
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isInitialized: false,

  setSession: (user, accessToken) => set({ user, accessToken, isInitialized: true }),
  setUser: (user) => set({ user }),
  clearSession: () => set({ user: null, accessToken: null, isInitialized: true }),

  login: async (payload) => {
    const res = await api.post<ApiSuccessResponse<{ user: AuthUser; accessToken: string }>>(
      '/auth/login',
      payload
    );
    const { user, accessToken } = res.data.data;
    set({ user, accessToken, isInitialized: true });
    return user;
  },

  register: async (payload) => {
    const res = await api.post<ApiSuccessResponse<{ user: AuthUser; accessToken: string }>>(
      '/auth/register',
      payload
    );
    const { user, accessToken } = res.data.data;
    set({ user, accessToken, isInitialized: true });
    return user;
  },

  refreshSession: async () => {
    try {
      const res = await api.post<ApiSuccessResponse<{ user: AuthUser; accessToken: string }>>(
        '/auth/refresh'
      );
      const { user, accessToken } = res.data.data;
      set({ user, accessToken, isInitialized: true });
      return true;
    } catch {
      set({ user: null, accessToken: null, isInitialized: true });
      return false;
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      set({ user: null, accessToken: null, isInitialized: true });
    }
  },
}));

bindAuthBridge({
  getAccessToken: () => useAuthStore.getState().accessToken,
  setSession: (user, accessToken) => useAuthStore.getState().setSession(user, accessToken),
  clearSession: () => useAuthStore.getState().clearSession(),
});
