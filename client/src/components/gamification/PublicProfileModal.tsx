import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { EyeOff, Info, MapPin, Star, Truck, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  BadgeIllustration,
  CollectorRankEmblem,
  CourierBadgeIllustration,
  CourierRadarChart,
  TierEmblem,
} from '@/components/gamification/GamificationArtwork';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getCitizenEcoTier, getCollectorShiftProgress } from '@/lib/gamification';
import { cn, formatKg } from '@/lib/utils';
import { PublicUserProfileDto } from '@/types/order';

export function PublicProfileModal({
  profile,
  loading,
  onClose,
}: {
  profile: PublicUserProfileDto | null;
  loading: boolean;
  onClose: () => void;
}) {
  const isOpen = Boolean(profile || loading);
  const [inspectedBadge, setInspectedBadge] = useState<{
    id: string;
    title: string;
    description: string;
  } | null>(null);

  useEffect(() => {
    setInspectedBadge(null);
  }, [profile?.id, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyPaddingRight = document.body.style.paddingRight;

    document.documentElement.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
      document.documentElement.style.setProperty('--modal-scrollbar-comp', `${scrollbarWidth}px`);
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.paddingRight = prevBodyPaddingRight;
      document.documentElement.style.removeProperty('--modal-scrollbar-comp');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="animate-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Profil publik komunitas"
    >
      <div className="ios-card animate-modal-enter max-h-[90vh] w-full max-w-lg overflow-x-hidden overflow-y-auto border border-border bg-card p-5 shadow-[0_20px_50px_rgba(24,24,27,0.2)] sm:p-6">
        {loading || !profile ? (
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between">
              <Skeleton className="h-6 w-48 rounded-full" />
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <Skeleton className="ios-subcard h-24 w-full" />
            <Skeleton className="ios-subcard h-56 w-full" />
          </div>
        ) : profile.role === 'COLLECTOR' ? (
          (() => {
            const collectorRank = getCollectorShiftProgress(
              profile.completedOrders,
              profile.totalWeightKg
            );
            const rankLevel =
              profile.totalWeightKg >= 100 ? 3 : profile.totalWeightKg >= 25 ? 2 : 1;

            const courierBadges = [
              {
                id: 'courier-fast' as const,
                title: 'Tepat Waktu',
                unlocked: profile.onTimeRate >= 85 && profile.completedOrders >= 3,
                description:
                  'Menjaga ketepatan waktu penjemputan minimal 85% dari minimal 3 jemputan selesai.',
              },
              {
                id: 'courier-star' as const,
                title: 'Kurir Bintang 5',
                unlocked:
                  (profile.averageRating !== null && profile.averageRating >= 4.5) ||
                  profile.completedOrders >= 5,
                description:
                  'Meraih rating minimal 4.5 dari warga atau telah menuntaskan 5+ jemputan dengan baik.',
              },
              {
                id: 'courier-heavy' as const,
                title: 'Pejuang 100 kg',
                unlocked: profile.totalWeightKg >= 100,
                description:
                  'Berhasil mengangkut dan menimbang minimal 100 kg limbah terpilah warga Bandung.',
              },
            ];

            return (
              <>
                {/* Collector Header with Illustrated Rank Emblem */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <CollectorRankEmblem totalKg={profile.totalWeightKg} size={54} />
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F4F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#155E63]">
                        <Truck className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          Level {rankLevel} · {collectorRank.rankName}
                        </span>
                      </span>
                      <h2 className="mt-1 truncate font-display text-xl font-bold text-foreground">
                        {profile.fullName}
                      </h2>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{profile.baseDropPointName}</span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Tutup"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Courier Key Stats */}
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="ios-subcard bg-background p-3 text-center">
                    <p className="text-[11px] text-muted-foreground">Rating</p>
                    <p className="tabular-data mt-0.5 inline-flex items-center justify-center gap-1 font-display text-base font-bold text-[#8A5A12]">
                      <Star className="h-3.5 w-3.5 fill-[#8A5A12] text-[#8A5A12]" aria-hidden="true" />
                      {profile.averageRating !== null ? profile.averageRating.toFixed(1) : 'Baru'}
                    </p>
                  </div>
                  <div className="ios-subcard bg-background p-3 text-center">
                    <p className="text-[11px] text-muted-foreground">Jemputan</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-bold text-foreground">
                      {profile.completedOrders}x
                    </p>
                  </div>
                  <div className="ios-subcard bg-background p-3 text-center">
                    <p className="text-[11px] text-muted-foreground">Total Angkut</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-bold text-[#155E63]">
                      {formatKg(profile.totalWeightKg, 1)}
                    </p>
                  </div>
                </div>

                {/* Light Interactive Hexagonal Radar Chart */}
                <div className="mt-4">
                  <CourierRadarChart metrics={profile.radarMetrics} />
                </div>

                {/* Courier Badges (open frameless showcase + clickable info) */}
                <div className="mt-4 space-y-2.5">
                  <p className="text-xs font-semibold text-foreground">
                    Lencana Kurir ({courierBadges.filter((b) => b.unlocked).length}/{courierBadges.length})
                  </p>
                  <div className="grid grid-cols-3 gap-3 py-1">
                    {courierBadges.map((b) => {
                      const active = inspectedBadge?.id === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() =>
                            setInspectedBadge((curr) =>
                              curr?.id === b.id ? null : { id: b.id, title: b.title, description: b.description }
                            )
                          }
                          className="group flex flex-col items-center gap-1.5 text-center focus-visible:outline-none"
                        >
                          <div className="relative">
                            <CourierBadgeIllustration
                              badgeId={b.id}
                              unlocked={b.unlocked}
                              size={52}
                              className={cn(
                                'transition-transform duration-150 group-hover:scale-[1.04]',
                                active && 'ring-2 ring-[#155E63] ring-offset-2 rounded-[16px]'
                              )}
                            />
                            <span
                              aria-hidden="true"
                              className={cn(
                                'absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors',
                                active
                                  ? 'border-[#155E63] bg-[#155E63] text-white'
                                  : 'group-hover:border-[#155E63] group-hover:text-[#155E63]'
                              )}
                            >
                              <Info className="h-3 w-3" />
                            </span>
                          </div>
                          <span
                            className={cn(
                              'line-clamp-2 font-display text-xs font-bold leading-snug',
                              b.unlocked ? 'text-foreground' : 'text-muted-foreground'
                            )}
                          >
                            {b.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex h-[52px] flex-col justify-center rounded-[14px] bg-background px-3.5 text-xs">
                    {inspectedBadge ? (
                      <>
                        <p className="font-semibold text-[#155E63]">{inspectedBadge.title}</p>
                        <p className="line-clamp-1 text-muted-foreground">{inspectedBadge.description}</p>
                      </>
                    ) : (
                      <p className="text-center text-muted-foreground">
                        Klik lencana atau ikon info untuk melihat syarat pencapaiannya.
                      </p>
                    )}
                  </div>
                </div>

                {profile.topTags.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-foreground">
                      Apresiasi terbanyak dari warga
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {profile.topTags.map((t) => (
                        <span
                          key={t.tag}
                          className="inline-flex items-center gap-1 rounded-full bg-[#E9F4F4] px-3 py-1 text-xs font-medium text-[#155E63]"
                        >
                          <span>{t.tag}</span>
                          <span className="tabular-data opacity-75">({t.count})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-5 flex justify-end">
                  <Button type="button" variant="default" size="default" onClick={onClose}>
                    Tutup
                  </Button>
                </div>
              </>
            );
          })()
        ) : (
          (() => {
            const citizenTier = getCitizenEcoTier(profile.totalWeightKg);
            const displayedBadges = profile.badges.slice(0, 3);

            return (
              <>
                {/* Citizen Header with Illustrated Tier Emblem */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <TierEmblem level={citizenTier.level} size={54} />
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F4F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#155E63]">
                        Level {citizenTier.level} · {citizenTier.name}
                      </span>
                      <h2 className="mt-1 truncate font-display text-xl font-bold text-foreground">
                        {profile.fullName}
                        {profile.isSelf && (
                          <span className="ml-1.5 text-xs font-semibold text-[#155E63]">(Anda)</span>
                        )}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Bergabung{' '}
                        {new Date(profile.memberSince).toLocaleDateString('id-ID', {
                          month: 'short',
                          year: 'numeric',
                        })}
                        {' · '}
                        {profile.unlockedBadgesCount}/{profile.totalBadges} lencana terbuka
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Tutup"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Citizen Stats */}
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="ios-subcard bg-background p-3 text-center">
                    <p className="text-[11px] text-muted-foreground">Total Limbah</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-bold text-foreground">
                      {formatKg(profile.totalWeightKg, 1)}
                    </p>
                  </div>
                  <div className="ios-subcard bg-background p-3 text-center">
                    <p className="text-[11px] text-muted-foreground">CO₂e Dicegah</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-bold text-[#155E63]">
                      {profile.totalCo2Kg.toFixed(1)} kg
                    </p>
                  </div>
                  <div className="ios-subcard bg-background p-3 text-center">
                    <p className="text-[11px] text-muted-foreground">Setoran</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-bold text-foreground">
                      {profile.completedOrders}x
                    </p>
                  </div>
                </div>

                {/* Public Featured Badges (Frameless 3-column showcase + info button) */}
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground">
                      Lencana Pilihan Publik ({displayedBadges.length}/3)
                    </p>
                    {profile.isSelf && (
                      <Link
                        to="/profile"
                        onClick={onClose}
                        className="text-xs font-semibold text-[#155E63] hover:underline"
                      >
                        Atur pajangan
                      </Link>
                    )}
                  </div>

                  {!profile.showPublicBadges ? (
                    <div className="ios-subcard flex items-center gap-3 border border-dashed border-border bg-background p-4 text-xs text-muted-foreground">
                      <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {profile.isSelf
                          ? 'Pajangan lencana Anda sedang disembunyikan dari warga lain.'
                          : 'Warga ini memilih menyembunyikan lencana di profil publik.'}
                      </span>
                    </div>
                  ) : displayedBadges.length === 0 ? (
                    <div className="ios-subcard border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
                      Belum ada lencana yang dipajang.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-3 py-1">
                        {[0, 1, 2].map((slot) => {
                          const b = displayedBadges[slot];
                          if (!b) {
                            return (
                              <div
                                key={`empty-badge-${slot}`}
                                className="flex flex-col items-center justify-center gap-1.5 text-center opacity-50"
                              >
                                <span className="flex h-[56px] w-[56px] items-center justify-center rounded-[18px] border border-dashed border-border bg-background/60 text-xs text-muted-foreground">
                                  -
                                </span>
                                <span className="text-[11px] text-muted-foreground">Kosong</span>
                              </div>
                            );
                          }
                          const active = inspectedBadge?.id === b.id;
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() =>
                                setInspectedBadge((curr) =>
                                  curr?.id === b.id
                                    ? null
                                    : { id: b.id, title: b.title, description: b.description }
                                )
                              }
                              aria-label={`Lihat deskripsi lencana ${b.title}`}
                              className="group flex flex-col items-center gap-1.5 text-center focus-visible:outline-none"
                            >
                              <div className="relative">
                                <BadgeIllustration
                                  badgeId={b.id}
                                  unlocked
                                  size={56}
                                  className={cn(
                                    'transition-transform duration-150 group-hover:scale-[1.04]',
                                    active && 'rounded-[18px] ring-2 ring-[#155E63] ring-offset-2'
                                  )}
                                />
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors',
                                    active
                                      ? 'border-[#155E63] bg-[#155E63] text-white'
                                      : 'group-hover:border-[#155E63] group-hover:text-[#155E63]'
                                  )}
                                >
                                  <Info className="h-3 w-3" />
                                </span>
                              </div>
                              <p className="line-clamp-2 font-display text-xs font-bold leading-snug text-foreground">
                                {b.title}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      {/* Fixed-height badge description strip (0px layout jump) */}
                      <div className="flex h-[52px] flex-col justify-center rounded-[14px] bg-background px-3.5 text-xs">
                        {inspectedBadge ? (
                          <>
                            <p className="font-semibold text-[#155E63]">{inspectedBadge.title}</p>
                            <p className="line-clamp-1 text-muted-foreground">
                              {inspectedBadge.description}
                            </p>
                          </>
                        ) : (
                          <p className="text-center text-muted-foreground">
                            Klik lencana atau ikon info untuk melihat deskripsi pencapaiannya.
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-end gap-3">
                  {profile.isSelf && (
                    <Button asChild variant="outline" size="default" onClick={onClose}>
                      <Link to="/achievements">Buka Pencapaian</Link>
                    </Button>
                  )}
                  <Button type="button" variant="default" size="default" onClick={onClose}>
                    Tutup
                  </Button>
                </div>
              </>
            );
          })()
        )}
      </div>
    </div>,
    document.body
  );
}
