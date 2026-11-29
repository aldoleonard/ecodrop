import { useCallback, useEffect, useRef, useState } from 'react';
import { EyeOff, Info, Star, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  BadgeIllustration,
  CollectorRankEmblem,
  CourierBadgeIllustration,
  CourierRadarChart,
  TierEmblem,
} from '@/components/gamification/GamificationArtwork';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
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
  const [cachedProfile, setCachedProfile] = useState<PublicUserProfileDto | null>(profile);
  const [inspectedBadge, setInspectedBadge] = useState<{
    id: string;
    title: string;
    description: string;
  } | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [isScrollable, setIsScrollable] = useState(false);

  const checkScrollable = useCallback(() => {
    const el = bodyRef.current;
    if (!el) {
      setIsScrollable(false);
      return;
    }
    setIsScrollable(el.scrollHeight > el.clientHeight + 2);
  }, []);

  useEffect(() => {
    if (profile) setCachedProfile(profile);
  }, [profile]);

  useEffect(() => {
    setInspectedBadge(null);
  }, [profile?.id, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const raf = window.requestAnimationFrame(checkScrollable);
    const el = bodyRef.current;
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(checkScrollable) : null;
    if (el && observer) observer.observe(el);
    window.addEventListener('resize', checkScrollable);
    return () => {
      window.cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener('resize', checkScrollable);
    };
  }, [isOpen, profile?.id, profile?.role, loading, checkScrollable]);

  const activeProfile = profile ?? (loading ? null : cachedProfile);

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      ariaLabel="Profil publik komunitas"
      className="flex flex-col overflow-hidden p-0 pb-0 sm:p-0"
    >
        {loading || !activeProfile ? (
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <Skeleton className="h-6 w-48 rounded-full" />
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-secondary hover:text-tertiary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <Skeleton className="ios-subcard h-24 w-full" />
            <Skeleton className="ios-subcard h-56 w-full" />
          </div>
        ) : activeProfile.role === 'COLLECTOR' ? (
          (() => {
            const collectorRank = getCollectorShiftProgress(
              activeProfile.completedOrders,
              activeProfile.totalWeightKg
            );
            const rankLevel =
              activeProfile.totalWeightKg >= 100 ? 3 : activeProfile.totalWeightKg >= 25 ? 2 : 1;

            const courierBadges = activeProfile.badges ?? [];

            return (
              <>
                {/* Collector Strictly 2-Row Sticky Header (Divider ONLY when body actually scrolls) */}
                <div
                  className={cn(
                    'flex shrink-0 items-center justify-between gap-3 border-b px-5 py-4 transition-colors sm:px-6',
                    isScrollable ? 'border-border/70' : 'border-transparent sm:pb-2'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <CollectorRankEmblem totalKg={activeProfile.totalWeightKg} size={46} />
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-lg font-extrabold leading-tight text-foreground">
                        {activeProfile.fullName}
                      </h2>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        <span className="font-bold text-primary">
                          Lv.{rankLevel} {collectorRank.rankName}
                        </span>
                        {' · '}
                        <span>{activeProfile.baseDropPointName}</span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Tutup"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-secondary hover:text-tertiary"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Scrollable Body */}
                <div ref={bodyRef} className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
                {/* Courier Key Stats (Material You tonal cards inside Pure White modal) */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="ios-chip bg-surface-low p-3 text-center">
                    <p className="text-xs font-medium text-muted-foreground">Rating</p>
                    <p className="tabular-data mt-0.5 inline-flex items-center justify-center gap-1 font-display text-base font-extrabold text-warning">
                      <Star className="h-3.5 w-3.5 fill-warning text-warning" aria-hidden="true" />
                      {activeProfile.averageRating !== null ? activeProfile.averageRating.toFixed(1) : 'Baru'}
                    </p>
                  </div>
                  <div className="ios-chip bg-surface-low p-3 text-center">
                    <p className="text-xs font-medium text-muted-foreground">Jemputan</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-extrabold text-foreground">
                      {activeProfile.completedOrders}x
                    </p>
                  </div>
                  <div className="ios-chip bg-primary-soft p-3 text-center">
                    <p className="text-xs font-medium text-tertiary/80">Total Angkut</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-extrabold text-primary">
                      {formatKg(activeProfile.totalWeightKg, 1)}
                    </p>
                  </div>
                </div>

                {/* Light Interactive Hexagonal Radar Chart */}
                <div className="mt-4">
                  <CourierRadarChart metrics={activeProfile.radarMetrics} />
                </div>

                {/* Courier Badges (Tonal 3-column showcase — pixel-matched with Citizen dialog) */}
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-foreground">
                      Lencana Pilihan Publik ({courierBadges.length}/3)
                    </p>
                    {activeProfile.isSelf && (
                      <Link
                        to="/collector/profile"
                        onClick={onClose}
                        className="text-xs font-bold text-primary hover:underline"
                      >
                        Atur pajangan
                      </Link>
                    )}
                  </div>

                  {!activeProfile.showPublicBadges ? (
                    <div className="ios-subcard flex items-center gap-3 border border-dashed border-border bg-surface-low p-4 text-xs text-muted-foreground">
                      <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Kurir ini menyembunyikan tampilan lencana dari profil publik.</span>
                    </div>
                  ) : courierBadges.length === 0 ? (
                    <div className="ios-subcard border border-dashed border-border bg-surface-low p-4 text-center text-xs text-muted-foreground">
                      Belum ada lencana terbuka yang dipajang.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-2.5 py-1">
                        {[0, 1, 2].map((slot) => {
                          const b = courierBadges[slot];
                          if (!b) {
                            return (
                              <div
                                key={`empty-courier-badge-${slot}`}
                                className="ios-chip flex flex-col items-center justify-center gap-1.5 bg-surface-low/60 p-3 text-center opacity-60"
                              >
                                <span className="flex h-[52px] w-[52px] items-center justify-center rounded-[16px] border border-dashed border-border bg-card text-xs text-muted-foreground">
                                  -
                                </span>
                                <span className="text-xs text-muted-foreground">Kosong</span>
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
                                  curr?.id === b.id ? null : { id: b.id, title: b.title, description: b.description }
                                )
                              }
                              aria-label={`Lihat deskripsi lencana ${b.title}`}
                              className={cn(
                                'ios-chip group flex flex-col items-center gap-2 p-3 text-center transition-colors focus-visible:outline-none',
                                active
                                  ? 'bg-secondary text-tertiary ring-1 ring-inset ring-primary/35'
                                  : 'bg-surface-low hover:bg-primary-soft/80'
                              )}
                            >
                              <div className="relative">
                                <CourierBadgeIllustration
                                  badgeId={b.id}
                                  unlocked={b.unlocked}
                                  size={52}
                                  className="transition-transform duration-150 group-hover:scale-[1.04]"
                                />
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors',
                                    active
                                      ? 'border-primary bg-primary text-white'
                                      : 'group-hover:border-primary group-hover:text-primary'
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
                      <div
                        className={cn(
                          'ios-chip flex min-h-[54px] flex-col justify-center px-3.5 py-2 text-xs transition-colors',
                          inspectedBadge ? 'bg-primary-soft' : 'bg-surface-low'
                        )}
                      >
                        {inspectedBadge ? (
                          <>
                            <p className="font-bold text-primary">{inspectedBadge.title}</p>
                            <p className="line-clamp-1 text-tertiary/85">{inspectedBadge.description}</p>
                          </>
                        ) : (
                          <p className="text-center text-muted-foreground">
                            Klik lencana atau ikon info untuk melihat syarat pencapaiannya.
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {activeProfile.topTags.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-foreground">
                      Apresiasi terbanyak dari warga
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activeProfile.topTags.map((t) => (
                        <span
                          key={t.tag}
                          className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary"
                        >
                          <span>{t.tag}</span>
                          <span className="tabular-data opacity-75">({t.count})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                </div>

                <div
                  className={cn(
                    'flex shrink-0 justify-end border-t bg-card px-5 py-3.5 pb-[calc(14px+env(safe-area-inset-bottom,0px))] transition-colors sm:px-6 sm:py-4',
                    isScrollable ? 'border-border/70' : 'border-transparent sm:pt-2'
                  )}
                >
                  <Button type="button" variant="default" size="default" onClick={onClose} className="w-full sm:w-auto">
                    Tutup
                  </Button>
                </div>
              </>
            );
          })()
        ) : (
          (() => {
            const citizenTier = getCitizenEcoTier(activeProfile.totalWeightKg);
            const displayedBadges = activeProfile.badges.slice(0, 3);

            return (
              <>
                {/* Citizen Strictly 2-Row Sticky Header (Divider ONLY when body actually scrolls) */}
                <div
                  className={cn(
                    'flex shrink-0 items-center justify-between gap-3 border-b px-5 py-4 transition-colors sm:px-6',
                    isScrollable ? 'border-border/70' : 'border-transparent sm:pb-2'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <TierEmblem level={citizenTier.level} size={46} />
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-lg font-extrabold leading-tight text-foreground">
                        {activeProfile.fullName}
                        {activeProfile.isSelf && (
                          <span className="ml-1.5 text-xs font-bold text-primary">(Anda)</span>
                        )}
                      </h2>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        <span className="font-bold text-primary">
                          Lv.{citizenTier.level} {citizenTier.name}
                        </span>
                        {' · '}
                        <span>
                          {activeProfile.unlockedBadgesCount}/{activeProfile.totalBadges} lencana
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Tutup"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-secondary hover:text-tertiary"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Scrollable Body */}
                <div ref={bodyRef} className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
                {/* Citizen Stats (Material You tonal cards inside Pure White modal) */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="ios-chip bg-surface-low p-3 text-center">
                    <p className="text-xs font-medium text-muted-foreground">Total Limbah</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-extrabold text-foreground">
                      {formatKg(activeProfile.totalWeightKg, 1)}
                    </p>
                  </div>
                  <div className="ios-chip bg-primary-soft p-3 text-center">
                    <p className="text-xs font-medium text-tertiary/80">CO₂e Dicegah</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-extrabold text-primary">
                      {activeProfile.totalCo2Kg.toFixed(1)} kg
                    </p>
                  </div>
                  <div className="ios-chip bg-surface-low p-3 text-center">
                    <p className="text-xs font-medium text-muted-foreground">Setoran</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-extrabold text-foreground">
                      {activeProfile.completedOrders}x
                    </p>
                  </div>
                </div>

                {/* Public Featured Badges (Tonal 3-column showcase + info button) */}
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-foreground">
                      Lencana Pilihan Publik ({displayedBadges.length}/3)
                    </p>
                    {activeProfile.isSelf && (
                      <Link
                        to="/profile"
                        onClick={onClose}
                        className="text-xs font-bold text-primary hover:underline"
                      >
                        Atur pajangan
                      </Link>
                    )}
                  </div>

                  {!activeProfile.showPublicBadges ? (
                    <div className="ios-subcard flex items-center gap-3 border border-dashed border-border bg-surface-low p-4 text-xs text-muted-foreground">
                      <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {activeProfile.isSelf
                          ? 'Pajangan lencana Anda sedang disembunyikan dari warga lain.'
                          : 'Warga ini memilih menyembunyikan lencana di profil publik.'}
                      </span>
                    </div>
                  ) : displayedBadges.length === 0 ? (
                    <div className="ios-subcard border border-dashed border-border bg-surface-low p-4 text-center text-xs text-muted-foreground">
                      Belum ada lencana yang dipajang.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-2.5 py-1">
                        {[0, 1, 2].map((slot) => {
                          const b = displayedBadges[slot];
                          if (!b) {
                            return (
                              <div
                                key={`empty-badge-${slot}`}
                                className="ios-chip flex flex-col items-center justify-center gap-1.5 bg-surface-low/60 p-3 text-center opacity-60"
                              >
                                <span className="flex h-[52px] w-[52px] items-center justify-center rounded-[16px] border border-dashed border-border bg-card text-xs text-muted-foreground">
                                  -
                                </span>
                                <span className="text-xs text-muted-foreground">Kosong</span>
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
                              className={cn(
                                'ios-chip group flex flex-col items-center gap-2 p-3 text-center transition-colors focus-visible:outline-none',
                                active
                                  ? 'bg-secondary text-tertiary ring-1 ring-inset ring-primary/35'
                                  : 'bg-surface-low hover:bg-primary-soft/80'
                              )}
                            >
                              <div className="relative">
                                <BadgeIllustration
                                  badgeId={b.id}
                                  unlocked
                                  size={52}
                                  className="transition-transform duration-150 group-hover:scale-[1.04]"
                                />
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors',
                                    active
                                      ? 'border-primary bg-primary text-white'
                                      : 'group-hover:border-primary group-hover:text-primary'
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
                      <div
                        className={cn(
                          'ios-chip flex min-h-[54px] flex-col justify-center px-3.5 py-2 text-xs transition-colors',
                          inspectedBadge ? 'bg-primary-soft' : 'bg-surface-low'
                        )}
                      >
                        {inspectedBadge ? (
                          <>
                            <p className="font-bold text-primary">{inspectedBadge.title}</p>
                            <p className="line-clamp-1 text-tertiary/85">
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

                </div>

                <div
                  className={cn(
                    'flex shrink-0 flex-col-reverse gap-2.5 border-t bg-card px-5 py-3.5 pb-[calc(14px+env(safe-area-inset-bottom,0px))] transition-colors sm:flex-row sm:items-center sm:justify-end sm:px-6 sm:py-4',
                    isScrollable ? 'border-border/70' : 'border-transparent sm:pt-2'
                  )}
                >
                  {activeProfile.isSelf && (
                    <Button asChild variant="tonal" size="default" onClick={onClose} className="w-full sm:w-auto">
                      <Link to="/achievements">Buka Pencapaian</Link>
                    </Button>
                  )}
                  <Button type="button" variant="default" size="default" onClick={onClose} className="w-full sm:w-auto">
                    Tutup
                  </Button>
                </div>
              </>
            );
          })()
        )}
    </Modal>
  );
}
