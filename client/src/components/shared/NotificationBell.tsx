import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn, formatDateTime } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';
import { NotificationItem } from '@/types/wallet';

export function NotificationBell() {
  const user = useAuthStore((s) => s.user);
  const { sseStatus, notifications, unreadCount, markAsRead, markAllAsRead, connect } =
    useRealtimeStore();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function handleSelectNotification(item: NotificationItem) {
    if (!item.isRead) {
      void markAsRead(item.id);
    }
    setOpen(false);

    if (user?.role === 'USER') {
      if (item.type.startsWith('ORDER_') && item.referenceId) {
        navigate(`/orders/${item.referenceId}`);
        return;
      }
      if (item.type.startsWith('REWARD_')) {
        navigate('/rewards');
        return;
      }
      if (item.type.startsWith('PAYOUT_')) {
        navigate('/wallet');
        return;
      }
    } else if (user?.role === 'COLLECTOR') {
      navigate('/collector/manifest');
    }
  }

  return (
    <div className="relative flex items-center gap-2" ref={panelRef}>
      {/* Quiet SSE Live Connection Indicator */}
      {sseStatus === 'connected' ? (
        <span
          className="hidden items-center gap-1.5 rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[11px] font-semibold text-[#0B7285] sm:inline-flex"
          title="Pembaruan real-time aktif"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#0B7285]" aria-hidden="true" />
          <span>Live</span>
        </span>
      ) : sseStatus === 'connecting' ? (
        <span className="hidden items-center gap-1 rounded-full border border-yellow-300 bg-yellow-100 px-2.5 py-1 text-[11px] font-medium text-[#854D0E] sm:inline-flex">
          <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
          <span>Menyambung</span>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => void connect()}
          className="hidden items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted sm:inline-flex"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          <span>Sambungkan</span>
        </button>
      )}

      {/* Bell Trigger */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifikasi${unreadCount > 0 ? `, ${unreadCount} belum dibaca` : ''}`}
        aria-expanded={open}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="tabular-data absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Popover */}
      {open && (
        <div
          role="region"
          aria-label="Daftar Notifikasi"
          className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-border bg-card shadow-lg sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <p className="font-display text-sm font-bold text-foreground">Notifikasi</p>
              <p className="text-[11px] text-muted-foreground">
                {unreadCount > 0 ? `${unreadCount} belum dibaca` : 'Semua sudah dibaca'}
              </p>
            </div>
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" onClick={() => void markAllAsRead()}>
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tandai Semua</span>
              </Button>
            )}
          </div>

          <div className="max-h-96 divide-y divide-border overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">
                Belum ada notifikasi aktivitas.
              </p>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNotification(item)}
                  className={cn(
                    'flex w-full flex-col items-start gap-1 px-4 py-3 text-left transition-colors hover:bg-muted/60',
                    !item.isRead && 'bg-primary-soft/35'
                  )}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{item.title}</span>
                    {!item.isRead && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-xs leading-4 text-muted-foreground">{item.message}</p>
                  <span className="tabular-data text-[10px] text-muted-foreground">
                    {formatDateTime(item.createdAt)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
