import { useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Custom Swiss editorial SVG emblems for the 4 Eco-Tier levels.
 * Crafted to match EcoDrop's matte 60-30-10 palette (Deep Charcoal, Deep Petrol, Light Petrol, Warm Sand).
 */
export function TierEmblem({
  level,
  size = 48,
  darkSurface = false,
  className,
}: {
  level: number;
  size?: number;
  darkSurface?: boolean;
  className?: string;
}) {
  const baseFill = darkSurface ? '#0F5E43' : '#F4F7F5';
  const strokeColor = darkSurface ? '#1E8A63' : '#DCE5DF';
  const petrol = darkSurface ? '#CBEEDD' : '#167956';
  const petrolSoft = darkSurface ? '#167956' : '#EAF7F0';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      {/* Level 1: Perintis — Minimalist Sprout & Rising Arc */}
      {level === 1 && (
        <>
          <rect x="4" y="4" width="56" height="56" rx="18" fill={baseFill} stroke={strokeColor} strokeWidth="1.5" />
          <circle cx="32" cy="36" r="14" fill={petrolSoft} />
          <path d="M32 46V27" stroke={petrol} strokeWidth="2.5" strokeLinecap="round" />
          <path
            d="M32 33C32 25 25 20 18 21C18 29 24 34 32 33Z"
            fill={petrol}
            fillOpacity={darkSurface ? '0.85' : '0.9'}
          />
          <path
            d="M32 29C32 22 39 17 46 18C46 25 40 30 32 29Z"
            fill={darkSurface ? '#D4D4D8' : '#101A15'}
          />
          <path d="M22 46H42" stroke={petrol} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.45" />
        </>
      )}

      {/* Level 2: Kontributor — Circular Loop & Dual Leaf */}
      {level === 2 && (
        <>
          <rect x="4" y="4" width="56" height="56" rx="18" fill={baseFill} stroke={strokeColor} strokeWidth="1.5" />
          <circle cx="32" cy="32" r="18" fill={petrolSoft} />
          <path
            d="M44 26A13.5 13.5 0 0 0 21 22"
            stroke={petrol}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M20 38A13.5 13.5 0 0 0 43 42"
            stroke={darkSurface ? '#FFFFFF' : '#101A15'}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path d="M40 26H45V21" stroke={petrol} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path
            d="M24 38H19V43"
            stroke={darkSurface ? '#FFFFFF' : '#101A15'}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="32" r="5" fill={petrol} />
        </>
      )}

      {/* Level 3: Penggerak — Precision Compass Star & Orbit */}
      {level === 3 && (
        <>
          <rect x="4" y="4" width="56" height="56" rx="18" fill={baseFill} stroke={strokeColor} strokeWidth="1.5" />
          <circle cx="32" cy="32" r="19" stroke={petrol} strokeWidth="1.5" strokeDasharray="3 3" strokeOpacity="0.55" />
          <path
            d="M32 13L36.5 27.5L51 32L36.5 36.5L32 51L27.5 36.5L13 32L27.5 27.5L32 13Z"
            fill={petrol}
          />
          <circle cx="32" cy="32" r="5.5" fill={darkSurface ? '#101A15' : '#FFFFFF'} />
          <circle cx="32" cy="32" r="2.5" fill="#8A5A12" />
        </>
      )}

      {/* Level 4: Pelopor Bandung — Botanical Emerald Shield & Crown */}
      {level >= 4 && (
        <>
          <rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="18"
            fill={darkSurface ? '#0F5E43' : '#167956'}
            stroke={darkSurface ? '#CBEEDD' : '#0B4A34'}
            strokeOpacity={darkSurface ? '0.45' : '0.3'}
            strokeWidth="1.5"
          />
          <path
            d="M32 13L46 19V31C46 40.5 39.8 47.4 32 51C24.2 47.4 18 40.5 18 31V19L32 13Z"
            fill="#0B4A34"
          />
          <path
            d="M32 18L41 22V30.5C41 37.3 36.9 42.3 32 45C27.1 42.3 23 37.3 23 30.5V22L32 18Z"
            fill="#CBEEDD"
            fillOpacity="0.28"
          />
          {/* Subtle architectural spire nod to Bandung */}
          <path d="M32 22V38" stroke="#CBEEDD" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M26 30H38" stroke="#CBEEDD" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="32" cy="22" r="2.2" fill="#FFFFFF" />
        </>
      )}
    </svg>
  );
}

/**
 * Custom illustrated achievement badge medals (no generic icon-in-circle).
 */
export function BadgeIllustration({
  badgeId,
  unlocked,
  size = 52,
  className,
}: {
  badgeId: string;
  unlocked: boolean;
  size?: number;
  className?: string;
}) {
  const bg = unlocked ? '#EAF7F0' : '#F4F7F5';
  const stroke = unlocked ? '#167956' : '#94A39B';
  const ink = unlocked ? '#0B4A34' : '#94A39B';
  const accent = unlocked ? '#167956' : '#CBD6CF';
  const gold = unlocked ? '#B4690E' : '#CBD6CF';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0 transition-opacity', !unlocked && 'opacity-70', className)}
    >
      {/* Outer sculpted hex-rounded medal */}
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="18"
        fill={bg}
        stroke={unlocked ? '#167956' : '#DCE5DF'}
        strokeOpacity={unlocked ? '0.28' : '1'}
        strokeWidth="1.5"
      />

      {/* 1. Setoran Pertama: Parcel box + sprouting leaf */}
      {badgeId === 'first-order' && (
        <>
          <rect x="18" y="28" width="28" height="20" rx="5" fill={unlocked ? '#FFFFFF' : '#EFECE7'} stroke={ink} strokeWidth="2" />
          <path d="M18 35H46" stroke={stroke} strokeWidth="1.8" />
          <path d="M32 28V48" stroke={stroke} strokeWidth="1.8" />
          <path d="M32 28C32 20 25 16 20 17C20 23 25 28 32 28Z" fill={accent} />
          <path d="M32 26C32 19 38 15 44 16C44 22 39 26 32 26Z" fill={ink} />
        </>
      )}

      {/* 2. Rutin 3x Setor: Three rising milestone bars + check arc */}
      {badgeId === 'consistent-3' && (
        <>
          <rect x="16" y="36" width="8" height="12" rx="3" fill={unlocked ? '#CBEEDD' : '#E5E7EB'} />
          <rect x="28" y="28" width="8" height="20" rx="3" fill={accent} />
          <rect x="40" y="19" width="8" height="29" rx="3" fill={ink} />
          <path d="M17 25L27 17L35 21L45 13" stroke={gold} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {/* 3. Warga Aktif 8x: Ribbon medal + 8-point starburst */}
      {badgeId === 'loyal-8' && (
        <>
          <path d="M24 38L20 51L27 47L30 52L32 41" fill={accent} />
          <path d="M40 38L44 51L37 47L34 52L32 41" fill={ink} />
          <circle cx="32" cy="27" r="13" fill={unlocked ? '#FFFFFF' : '#EFECE7'} stroke={accent} strokeWidth="2.4" />
          <path
            d="M32 18L34.5 24.5L41 27L34.5 29.5L32 36L29.5 29.5L23 27L29.5 24.5L32 18Z"
            fill={gold}
          />
        </>
      )}

      {/* 4. Pilah 3 Kategori: Three interlocking sorted bins/circles */}
      {badgeId === 'variety-sorter' && (
        <>
          <circle cx="32" cy="22" r="9" fill={accent} />
          <circle cx="22" cy="39" r="9" fill={ink} />
          <circle cx="42" cy="39" r="9" fill={unlocked ? '#CBEEDD' : '#E4E4E7'} stroke={stroke} strokeWidth="1.5" />
          <circle cx="32" cy="33" r="4" fill="#FFFFFF" />
        </>
      )}

      {/* 5. Pilah 5 Kategori: Precision 5-petal radial prism */}
      {badgeId === 'master-sorter' && (
        <>
          <polygon
            points="32,14 48,25 42,45 22,45 16,25"
            fill={unlocked ? '#FFFFFF' : '#EFECE7'}
            stroke={accent}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <polygon
            points="32,20 42,27 38,40 26,40 22,27"
            fill={accent}
          />
          <circle cx="32" cy="32" r="4.5" fill={unlocked ? '#CBEEDD' : '#E4E4E7'} />
        </>
      )}

      {/* 6. Mandiri ke Drop-Point: Location pin + QR/hub check */}
      {badgeId === 'self-dropoff-hero' && (
        <>
          <path
            d="M32 14C23.7 14 17 20.5 17 28.6C17 38.8 32 50 32 50C32 50 47 38.8 47 28.6C47 20.5 40.3 14 32 14Z"
            fill={ink}
          />
          <circle cx="32" cy="28" r="7.5" fill={unlocked ? '#CBEEDD' : '#E4E4E7'} />
          <path d="M29 28L31.2 30.2L35.5 25.8" stroke="#101A15" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {/* 4. Penyelamat Limbah Khusus: Circuit/Drop shield */}
      {(badgeId === 'special-waste' || badgeId === 'ewaste-hero' || badgeId === 'oil-saver') && (
        <>
          <path
            d="M32 15C32 15 45 27.5 45 36.5C45 43.4 39.2 49 32 49C24.8 49 19 43.4 19 36.5C19 27.5 32 15 32 15Z"
            fill={accent}
          />
          <path
            d="M33 25L26.5 35H32.5L31 43L37.5 33H31.5L33 25Z"
            fill="#FFFFFF"
          />
        </>
      )}

      {/* 5. Target 20 kg: Precision scale & weight block */}
      {(badgeId === 'weight-20' || badgeId === 'bandung-pioneer') && (
        <>
          <path d="M23 24C23 19.6 27 16 32 16C37 16 41 19.6 41 24" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M17 24H47L50 47C50.2 48.6 49 50 47.4 50H16.6C15 50 13.8 48.6 14 47L17 24Z"
            fill={ink}
          />
          <text
            x="32"
            y="41"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12"
            fontWeight="700"
            fontFamily="'Manrope', system-ui, sans-serif"
          >
            20kg
          </text>
        </>
      )}

      {/* 6. Penjaga 40 kg CO2e: Clean globe + leaf canopy */}
      {(badgeId === 'co2-40' || badgeId === 'co2-guardian') && (
        <>
          <circle cx="32" cy="33" r="16" fill={unlocked ? '#FFFFFF' : '#EFECE7'} stroke={accent} strokeWidth="2.2" />
          <path d="M16.5 33H47.5" stroke={accent} strokeWidth="1.6" strokeOpacity="0.45" />
          <ellipse cx="32" cy="33" rx="7.5" ry="16" stroke={accent} strokeWidth="1.6" strokeOpacity="0.45" />
          <path d="M32 38C32 29 39 23 47 24C47 32 41 38 32 38Z" fill={accent} />
          <path d="M32 38C32 32 26 28 20 29C20 35 25 39 32 38Z" fill={ink} />
        </>
      )}
    </svg>
  );
}

export interface RadarMetric {
  key: string;
  label: string;
  value: number;
  detail?: string;
}

const RADAR_DESCRIPTIONS: Record<string, string> = {
  speed: 'Ketepatan datang sesuai slot waktu dan kecepatan penanganan jemputan.',
  accuracy: 'Kesesuaian timbangan aktual serta konsistensi penyelesaian tugas.',
  friendliness: 'Sikap ramah, sopan, dan komunikatif berdasarkan ulasan warga.',
  neatness: 'Kerapian penanganan limbah terpilah saat penjemputan di lokasi.',
  consistency: 'Tingkat penyelesaian tugas tanpa penolakan dan keaktifan rutin.',
  impact: 'Total akumulasi berat limbah daur ulang yang berhasil diangkut.',
};

/**
 * Custom Swiss editorial SVG emblems for Courier Ranks (Kurir Lapangan, Kurir Andalan, Kapten Rute).
 */
export function CollectorRankEmblem({
  totalKg,
  size = 48,
  className,
}: {
  totalKg: number;
  size?: number;
  className?: string;
}) {
  const level = totalKg >= 100 ? 3 : totalKg >= 25 ? 2 : 1;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      {level === 1 && (
        <>
          <rect x="4" y="4" width="56" height="56" rx="18" fill="#F4F7F5" stroke="#DCE5DF" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="16" fill="#EAF7F0" />
          <path d="M22 36H42M24 36L27 25H37L40 36" stroke="#167956" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="27" cy="40" r="3" fill="#0B4A34" />
          <circle cx="37" cy="40" r="3" fill="#0B4A34" />
        </>
      )}
      {level === 2 && (
        <>
          <rect x="4" y="4" width="56" height="56" rx="18" fill="#EAF7F0" stroke="#167956" strokeOpacity="0.25" strokeWidth="1.5" />
          <path d="M32 15L36.5 25.5L48 27L39.5 34.8L41.8 46L32 40.5L22.2 46L24.5 34.8L16 27L27.5 25.5L32 15Z" fill="#167956" />
          <circle cx="32" cy="32" r="4.5" fill="#FFFFFF" />
        </>
      )}
      {level >= 3 && (
        <>
          <rect x="4" y="4" width="56" height="56" rx="18" fill="#167956" stroke="#0B4A34" strokeOpacity="0.3" strokeWidth="1.5" />
          <path d="M32 13L46 19.5V31.5C46 40.8 39.8 47.4 32 51C24.2 47.4 18 40.8 18 31.5V19.5L32 13Z" fill="#0B4A34" />
          <path d="M25 32L30 37L40 26" stroke="#CBEEDD" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

/**
 * Custom Material You Botanical SVG illustrations for Courier Achievement Badges.
 */
export function CourierBadgeIllustration({
  badgeId,
  unlocked,
  size = 52,
  className,
}: {
  badgeId: string;
  unlocked: boolean;
  size?: number;
  className?: string;
}) {
  const bg = unlocked ? '#EAF7F0' : '#F4F7F5';
  const stroke = unlocked ? '#167956' : '#94A39B';
  const ink = unlocked ? '#0B4A34' : '#94A39B';
  const accent = unlocked ? '#167956' : '#CBD6CF';
  const gold = unlocked ? '#B4690E' : '#CBD6CF';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0 transition-opacity', !unlocked && 'opacity-65', className)}
    >
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="18"
        fill={bg}
        stroke={unlocked ? '#167956' : '#E8E6E1'}
        strokeOpacity={unlocked ? '0.28' : '1'}
        strokeWidth="1.5"
      />
      {badgeId === 'courier-first' && (
        <>
          <rect x="16" y="23" width="22" height="16" rx="4" fill={unlocked ? '#FFFFFF' : '#EFECE7'} stroke={ink} strokeWidth="2.2" />
          <path d="M38 28H45L49 33V39H38V28Z" fill={accent} />
          <circle cx="24" cy="42" r="3.5" fill={ink} />
          <circle cx="43" cy="42" r="3.5" fill={ink} />
        </>
      )}
      {badgeId === 'courier-routine' && (
        <>
          <rect x="18" y="34" width="6" height="12" rx="2" fill={stroke} />
          <rect x="29" y="27" width="6" height="19" rx="2" fill={accent} />
          <rect x="40" y="19" width="6" height="27" rx="2" fill={ink} />
          <path d="M18 27L29 20L40 15" stroke={gold} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {badgeId === 'courier-veteran' && (
        <>
          <circle cx="32" cy="27" r="11" fill={unlocked ? '#FFFFFF' : '#EFECE7'} stroke={accent} strokeWidth="2.4" />
          <path d="M27 36L24 49L32 45L40 49L37 36" fill={accent} />
          <circle cx="32" cy="27" r="4" fill={gold} />
        </>
      )}
      {badgeId === 'courier-fast' && (
        <>
          <circle cx="32" cy="34" r="15" fill={unlocked ? '#FFFFFF' : '#EFECE7'} stroke={ink} strokeWidth="2.2" />
          <path d="M27 15H37" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M32 34V25" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M32 34L39 38" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="32" cy="34" r="2.5" fill={accent} />
        </>
      )}
      {badgeId === 'courier-star' && (
        <>
          <path
            d="M32 15L36.8 25.4L48 27L39.8 34.8L41.8 46L32 40.6L22.2 46L24.2 34.8L16 27L27.2 25.4L32 15Z"
            fill={gold}
          />
          <circle cx="32" cy="32" r="4.5" fill="#FFFFFF" />
        </>
      )}
      {badgeId === 'courier-loved' && (
        <>
          <path
            d="M32 46C32 46 17 37.5 17 26.5C17 21.8 20.6 18 25.2 18C28.2 18 30.8 19.6 32 22C33.2 19.6 35.8 18 38.8 18C43.4 18 47 21.8 47 26.5C47 37.5 32 46 32 46Z"
            fill={accent}
          />
          <path d="M27 29.5L30.5 33L37.5 26" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {badgeId === 'courier-25kg' && (
        <>
          <path d="M25 24C25 20.1 28.1 17 32 17C35.9 17 39 20.1 39 24" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M19 24H45L48 45C48 46.7 46.7 48 45 48H19C17.3 48 16 46.7 16 45L19 24Z" fill={ink} />
          <text x="32" y="39" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="Manrope, sans-serif">
            25kg
          </text>
        </>
      )}
      {badgeId === 'courier-heavy' && (
        <>
          <path d="M16 41H48" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <rect x="20" y="21" width="24" height="20" rx="5" fill={accent} />
          <path d="M26 27H38M26 33H34" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="23" cy="45" r="3" fill={stroke} />
          <circle cx="41" cy="45" r="3" fill={stroke} />
        </>
      )}
      {badgeId === 'courier-reliable' && (
        <>
          <path d="M32 14L46 20V31C46 40.2 40 47 32 50C24 47 18 40.2 18 31V20L32 14Z" fill={accent} />
          <path d="M26 32L30.2 36.2L38.5 27.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {![
        'courier-first',
        'courier-routine',
        'courier-veteran',
        'courier-fast',
        'courier-star',
        'courier-loved',
        'courier-25kg',
        'courier-heavy',
        'courier-reliable',
      ].includes(badgeId) && (
        <circle cx="32" cy="32" r="12" fill={accent} />
      )}
    </svg>
  );
}

/**
 * Interactive Light-Theme Hexagonal Radar Chart (brand Manrope font, soft halo hover, fixed-height callout).
 */
export function CourierRadarChart({
  metrics,
  className,
}: {
  metrics: RadarMetric[];
  className?: string;
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const safeMetrics =
    metrics.length === 6
      ? metrics
      : [
          { key: 'speed', label: 'Kecepatan', value: 80 },
          { key: 'accuracy', label: 'Ketepatan', value: 85 },
          { key: 'friendliness', label: 'Keramahan', value: 90 },
          { key: 'neatness', label: 'Kerapian', value: 82 },
          { key: 'consistency', label: 'Konsistensi', value: 76 },
          { key: 'impact', label: 'Dampak Berat', value: 70 },
        ];

  const activeMetric = safeMetrics.find((m) => m.key === hoveredKey) ?? null;

  const cx = 210;
  const cy = 114;
  const maxR = 76;

  const angleFor = (idx: number) => ((-90 + idx * 60) * Math.PI) / 180;

  const pointAt = (idx: number, ratio: number) => {
    const a = angleFor(idx);
    return {
      x: cx + Math.cos(a) * maxR * ratio,
      y: cy + Math.sin(a) * maxR * ratio,
    };
  };

  const hexPoints = (ratio: number) =>
    safeMetrics
      .map((_, i) => {
        const p = pointAt(i, ratio);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

  const dataCoords = safeMetrics.map((m, i) =>
    pointAt(i, Math.max(0, Math.min(1, m.value / 100)))
  );
  const dataPolygon = dataCoords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const labelPositions: Array<{ x: number; y: number; anchor: 'start' | 'middle' | 'end' }> = [
    { x: cx, y: cy - maxR - 14, anchor: 'middle' },
    { x: cx + maxR + 10, y: cy - maxR * 0.42, anchor: 'start' },
    { x: cx + maxR + 10, y: cy + maxR * 0.56, anchor: 'start' },
    { x: cx, y: cy + maxR + 22, anchor: 'middle' },
    { x: cx - maxR - 10, y: cy + maxR * 0.56, anchor: 'end' },
    { x: cx - maxR - 10, y: cy - maxR * 0.42, anchor: 'end' },
  ];

  return (
    <div className={cn('ios-subcard w-full bg-surface-low p-3.5 sm:p-4', className)}>
      <svg
        viewBox="0 0 420 232"
        className="mx-auto h-auto w-full max-w-[420px] select-none"
        role="img"
        aria-label="Grafik radar performa kurir"
      >
        {/* Outer solid hexagon + 2 inner dashed hexagons */}
        <polygon points={hexPoints(1)} fill="#FFFFFF" stroke="#DCE5DF" strokeWidth="1.5" />
        <polygon points={hexPoints(0.66)} fill="none" stroke="#C5D4CB" strokeWidth="1" strokeDasharray="3 3" />
        <polygon points={hexPoints(0.33)} fill="none" stroke="#C5D4CB" strokeWidth="1" strokeDasharray="3 3" />

        {/* Subtle constant axis spokes */}
        {safeMetrics.map((m, i) => {
          const outer = pointAt(i, 1);
          return (
            <line
              key={m.key}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke="#DCE5DF"
              strokeWidth="1"
            />
          );
        })}

        {/* Filled performance polygon */}
        <polygon
          points={dataPolygon}
          fill="#167956"
          fillOpacity="0.18"
          stroke="#167956"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Interactive Vertex Dots with Soft Translucent Halo (hover + tap friendly) */}
        {safeMetrics.map((m, i) => {
          const pt = dataCoords[i];
          const isHovered = hoveredKey === m.key;
          return (
            <g
              key={`dot-${m.key}`}
              className="cursor-pointer"
              onClick={() => setHoveredKey((curr) => (curr === m.key ? null : m.key))}
              onMouseEnter={() => setHoveredKey(m.key)}
              onMouseLeave={() => setHoveredKey(null)}
            >
              <circle cx={pt.x} cy={pt.y} r="15" fill="transparent" />
              {isHovered && (
                <circle cx={pt.x} cy={pt.y} r="10" fill="#167956" fillOpacity="0.16" />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? '5' : '3.8'}
                fill={isHovered ? '#167956' : '#FFFFFF'}
                stroke="#167956"
                strokeWidth="2"
                className="transition-all duration-150"
              />
            </g>
          );
        })}

        {/* Center anchor */}
        <circle cx={cx} cy={cy} r="3" fill="#DCE5DF" />

        {/* Interactive Brand-Font Axis Labels + Percentage */}
        {safeMetrics.map((m, i) => {
          const pos = labelPositions[i];
          const isRight = pos.anchor === 'start';
          const isHovered = hoveredKey === m.key;
          return (
            <text
              key={`label-${m.key}`}
              x={pos.x}
              y={pos.y}
              textAnchor={pos.anchor}
              fontSize="11.5"
              fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
              className="cursor-pointer"
              onClick={() => setHoveredKey((curr) => (curr === m.key ? null : m.key))}
              onMouseEnter={() => setHoveredKey(m.key)}
              onMouseLeave={() => setHoveredKey(null)}
            >
              {isRight ? (
                <>
                  <tspan fill={isHovered ? '#167956' : '#101A15'} fontWeight="700">
                    {m.value}%
                  </tspan>
                  <tspan fill={isHovered ? '#167956' : '#495750'} fontWeight="500">
                    {' '}
                    {m.label}
                  </tspan>
                </>
              ) : (
                <>
                  <tspan fill={isHovered ? '#167956' : '#495750'} fontWeight="500">
                    {m.label}{' '}
                  </tspan>
                  <tspan fill={isHovered ? '#167956' : '#101A15'} fontWeight="700">
                    {m.value}%
                  </tspan>
                </>
              )}
            </text>
          );
        })}
      </svg>

      {/* Compact Fixed-Height Detail Strip (zero dialog height jump) */}
      <div className="ios-chip mt-2 flex min-h-[50px] flex-col justify-center bg-card px-3.5 py-2 text-xs">
        {activeMetric ? (
          <>
            <p className="font-display font-bold text-primary">
              {activeMetric.label} · {activeMetric.value}%
            </p>
            <p className="mt-0.5 line-clamp-2 leading-snug text-muted-foreground">
              {activeMetric.detail ??
                RADAR_DESCRIPTIONS[activeMetric.key] ??
                'Skor performa berdasarkan riwayat penjemputan.'}
            </p>
          </>
        ) : (
          <p className="text-center text-muted-foreground">
            Ketuk atau arahkan kursor ke titik grafik untuk melihat arti tiap metrik.
          </p>
        )}
      </div>
    </div>
  );
}
