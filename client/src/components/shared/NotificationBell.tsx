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
    <div className="relative flex items-center" ref={panelRef}>
      {/* Clean Bell Trigger (SSE status lives quietly inside the popover, not as a header pill) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifikasi${unreadCount > 0 ? `, ${unreadCount} belum dibaca` : ''}`}
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="tabular-data absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Popover: fixed inset-x-3 on mobile (zero horizontal overflow), absolute right-0 on desktop */}
      {open && (
        <div
          role="region"
          aria-label="Daftar Notifikasi"
          className="animate-popover-in fixed inset-x-3 top-[68px] z-[80] overflow-hidden rounded-[22px] border border-border bg-card shadow-[0_14px_36px_rgba(24,24,27,0.14)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[380px]"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <p className="font-display text-sm font-bold text-foreground">Notifikasi</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                <span>{unreadCount > 0 ? `${unreadCount} belum dibaca` : 'Semua sudah dibaca'}</span>
                <span> · </span>
                {sseStatus === 'connected' ? (
                  <span className="text-[#155E63]">Pembaruan otomatis aktif</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void connect()}
                    className="inline-flex items-center gap-1 font-medium text-foreground underline"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Sambungkan</span>
                  </button>
                )}
              </p>
            </div>
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" onClick={() => void markAllAsRead()}>
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tandai Semua</span>
              </Button>
            )}
          </div>

          {/* Exact 5 full items (5 * 92px = 460px, border-b inside border-box -> 0px clipping) */}
          <div
            className={cn(
              notifications.length > 5 ? 'max-h-[460px] overflow-y-auto' : 'overflow-hidden'
            )}
          >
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
                    'flex h-[92px] w-full flex-col justify-between border-b border-border px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-muted/60',
                    !item.isRead && 'bg-accent-soft/50'
                  )}
                >
                  <div className="space-y-0.5">
                    <div className="flex w-full items-start justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-foreground">{item.title}</span>
                      {!item.isRead && (
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                      )}
                    </div>
                    <p className="line-clamp-2 text-xs leading-4 text-muted-foreground">{item.message}</p>
                  </div>
                  <span className="tabular-data text-[11px] text-muted-foreground">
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
