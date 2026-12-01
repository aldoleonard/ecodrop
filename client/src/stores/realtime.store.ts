import { toast } from 'sonner';
import { create } from 'zustand';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { ApiSuccessResponse } from '@/types/auth';
import { NotificationItem } from '@/types/wallet';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export type SseStatus = 'disconnected' | 'connecting' | 'connected';

export interface CourierLiveLocation {
  orderId: string;
  bookingCode: string;
  lat: number;
  lng: number;
  etaMinutes: number;
  estimatedArrivalAt: string;
  updatedAt: string;
}

interface RealtimeState {
  sseStatus: SseStatus;
  notifications: NotificationItem[];
  unreadCount: number;
  lastOrderEventAt: number;
  lastWalletEventAt: number;
  courierLocations: Record<string, CourierLiveLocation>;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => void;
}

let activeEventSource: EventSource | null = null;
let reconnectTimer: number | null = null;
let reconnectAttempts = 0;

export const useRealtimeStore = create<RealtimeState>((set, get) => ({
  sseStatus: 'disconnected',
  notifications: [],
  unreadCount: 0,
  lastOrderEventAt: 0,
  lastWalletEventAt: 0,
  courierLocations: {},

  fetchNotifications: async () => {
    try {
      const res = await api.get<ApiSuccessResponse<{ items: NotificationItem[]; unreadCount: number }>>(
        '/notifications'
      );
      set({
        notifications: res.data.data.items,
        unreadCount: res.data.data.unreadCount,
      });
    } catch {
      // Non-blocking background sync.
    }
  },

  markAsRead: async (id) => {
    await api.patch(`/notifications/${id}/read`);
    set((state) => {
      const next = state.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      return {
        notifications: next,
        unreadCount: next.filter((n) => !n.isRead).length,
      };
    });
  },

  markAllAsRead: async () => {
    await api.patch('/notifications/read-all');
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
    }));
  },

  connect: async () => {
    const authUser = useAuthStore.getState().user;
    if (!authUser) return;

    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }

    set({ sseStatus: 'connecting' });
    void get().fetchNotifications();

    try {
      const ticketRes = await api.post<ApiSuccessResponse<{ ticket: string }>>('/sse/ticket');
      const ticket = ticketRes.data.data.ticket;
      const es = new EventSource(`${API_BASE_URL}/sse/stream?ticket=${encodeURIComponent(ticket)}`);
      activeEventSource = es;

      es.addEventListener('connected', () => {
        reconnectAttempts = 0;
        set({ sseStatus: 'connected' });
      });

      es.addEventListener('order:updated', () => {
        set({ lastOrderEventAt: Date.now() });
      });

      es.addEventListener('courier:location', (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as CourierLiveLocation;
          if (payload.orderId && typeof payload.lat === 'number' && typeof payload.lng === 'number') {
            set((state) => ({
              courierLocations: {
                ...state.courierLocations,
                [payload.orderId]: payload,
              },
            }));
          }
        } catch {
          // Ignore malformed courier location payload.
        }
      });

      es.addEventListener('wallet:updated', (event) => {
        set({ lastWalletEventAt: Date.now() });
        try {
          const payload = JSON.parse((event as MessageEvent).data) as { balance?: number };
          const currentUser = useAuthStore.getState().user;
          if (currentUser && typeof payload.balance === 'number') {
            useAuthStore.getState().setUser({ ...currentUser, pointsBalance: payload.balance });
          }
        } catch {
          // Ignore malformed event payload.
        }
      });

      es.addEventListener('notification:new', (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            title?: string;
            message?: string;
          };
          if (payload.title) {
            toast.message(payload.title, { description: payload.message });
          }
        } catch {
          // Ignore malformed payload.
        }
        void get().fetchNotifications();
      });

      es.onerror = () => {
        es.close();
        if (activeEventSource === es) activeEventSource = null;
        set({ sseStatus: 'disconnected' });

        if (!useAuthStore.getState().user) return;
        const delay = Math.min(30000, 2000 * Math.pow(2, reconnectAttempts));
        reconnectAttempts = Math.min(reconnectAttempts + 1, 5);
        reconnectTimer = window.setTimeout(() => {
          void get().connect();
        }, delay);
      };
    } catch {
      set({ sseStatus: 'disconnected' });
    }
  },

  disconnect: () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }
    reconnectAttempts = 0;
    set({ sseStatus: 'disconnected', notifications: [], unreadCount: 0 });
  },
}));
