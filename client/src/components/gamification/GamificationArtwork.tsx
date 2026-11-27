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
  const baseFill = darkSurface ? '#222226' : '#F6F5F2';
  const strokeColor = darkSurface ? '#323238' : '#E8E6E1';
  const petrol = darkSurface ? '#94D2D6' : '#155E63';
  const petrolSoft = darkSurface ? '#155E63' : '#E9F4F4';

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
            fill={darkSurface ? '#D4D4D8' : '#18181B'}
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
            stroke={darkSurface ? '#FFFFFF' : '#18181B'}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path d="M40 26H45V21" stroke={petrol} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path
            d="M24 38H19V43"
            stroke={darkSurface ? '#FFFFFF' : '#18181B'}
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
          <circle cx="32" cy="32" r="5.5" fill={darkSurface ? '#18181B' : '#FFFFFF'} />
          <circle cx="32" cy="32" r="2.5" fill="#8A5A12" />
        </>
      )}

      {/* Level 4: Pelopor Bandung — Architectural Shield & Crown */}
      {level >= 4 && (
        <>
          <rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="18"
            fill={darkSurface ? '#25252B' : '#18181B'}
            stroke={darkSurface ? '#3F3F46' : '#27272A'}
            strokeWidth="1.5"
          />
          <path
            d="M32 13L46 19V31C46 40.5 39.8 47.4 32 51C24.2 47.4 18 40.5 18 31V19L32 13Z"
            fill="#155E63"
          />
          <path
            d="M32 18L41 22V30.5C41 37.3 36.9 42.3 32 45C27.1 42.3 23 37.3 23 30.5V22L32 18Z"
            fill="#94D2D6"
            fillOpacity="0.22"
          />
          {/* Subtle architectural spire nod to Bandung */}
          <path d="M32 22V38" stroke="#94D2D6" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M26 30H38" stroke="#94D2D6" strokeWidth="2.4" strokeLinecap="round" />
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
  const bg = unlocked ? '#E9F4F4' : '#F6F5F2';
  const stroke = unlocked ? '#155E63' : '#A1A1AA';
  const ink = unlocked ? '#18181B' : '#A1A1AA';
  const accent = unlocked ? '#155E63' : '#D4D4D8';
  const gold = unlocked ? '#8A5A12' : '#D4D4D8';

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
        stroke={unlocked ? '#155E63' : '#E8E6E1'}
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
          <rect x="16" y="36" width="8" height="12" rx="3" fill={unlocked ? '#94D2D6' : '#E5E7EB'} />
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
          <circle cx="42" cy="39" r="9" fill={unlocked ? '#94D2D6' : '#E4E4E7'} stroke={stroke} strokeWidth="1.5" />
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
          <circle cx="32" cy="32" r="4.5" fill={unlocked ? '#94D2D6' : '#E4E4E7'} />
        </>
      )}

      {/* 6. Mandiri ke Drop-Point: Location pin + QR/hub check */}
      {badgeId === 'self-dropoff-hero' && (
        <>
          <path
            d="M32 14C23.7 14 17 20.5 17 28.6C17 38.8 32 50 32 50C32 50 47 38.8 47 28.6C47 20.5 40.3 14 32 14Z"
            fill={ink}
          />
          <circle cx="32" cy="28" r="7.5" fill={unlocked ? '#94D2D6' : '#E4E4E7'} />
          <path d="M29 28L31.2 30.2L35.5 25.8" stroke="#18181B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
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
            fontFamily="system-ui, sans-serif"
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
}

/**
 * Editorial Hexagonal Radar Chart (matches dark matte analytical aesthetic with dashed rings & % axes).
 */
export function CourierRadarChart({
  metrics,
  className,
}: {
  metrics: RadarMetric[];
  className?: string;
}) {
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

  const cx = 190;
  const cy = 122;
  const maxR = 74;

  // Angles starting at top-left (-150°), top-right (-30°)... or top (-90°) clockwise every 60°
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

  const dataPolygon = safeMetrics
    .map((m, i) => {
      const p = pointAt(i, Math.max(0.08, Math.min(1, m.value / 100)));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  // Label placement tuned cleanly around the 6 vertices
  const labelPositions: Array<{ x: number; y: number; anchor: 'start' | 'middle' | 'end' }> = [
    { x: cx, y: cy - maxR - 14, anchor: 'middle' }, // Top
    { x: cx + maxR + 12, y: cy - maxR * 0.45, anchor: 'start' }, // Top-right
    { x: cx + maxR + 12, y: cy + maxR * 0.58, anchor: 'start' }, // Bottom-right
    { x: cx, y: cy + maxR + 24, anchor: 'middle' }, // Bottom
    { x: cx - maxR - 12, y: cy + maxR * 0.58, anchor: 'end' }, // Bottom-left
    { x: cx - maxR - 12, y: cy - maxR * 0.45, anchor: 'end' }, // Top-left
  ];

  return (
    <div className={cn('ios-subcard bg-[#18181B] px-3 py-4 text-white', className)}>
      <svg
        viewBox="0 0 380 248"
        className="mx-auto h-auto w-full max-w-[380px]"
        role="img"
        aria-label="Grafik radar performa kurir"
      >
        {/* Outer solid hexagon + 2 inner dashed hexagons */}
        <polygon points={hexPoints(1)} fill="#202024" stroke="#3F3F46" strokeWidth="1.2" />
        <polygon points={hexPoints(0.66)} fill="none" stroke="#52525B" strokeWidth="1" strokeDasharray="3 3" />
        <polygon points={hexPoints(0.33)} fill="none" stroke="#52525B" strokeWidth="1" strokeDasharray="3 3" />

        {/* Axis spokes */}
        {safeMetrics.map((m, i) => {
          const outer = pointAt(i, 1);
          return (
            <line
              key={m.key}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke="#3F3F46"
              strokeWidth="1"
            />
          );
        })}

        {/* Filled performance polygon */}
        <polygon
          points={dataPolygon}
          fill="#94D2D6"
          fillOpacity="0.82"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />

        {/* Center dot */}
        <circle cx={cx} cy={cy} r="3.5" fill="#18181B" stroke="#71717A" strokeWidth="1.2" />

        {/* Crisp Axis Labels + Percentage */}
        {safeMetrics.map((m, i) => {
          const pos = labelPositions[i];
          const isRight = pos.anchor === 'start';
          return (
            <text
              key={m.key}
              x={pos.x}
              y={pos.y}
              textAnchor={pos.anchor}
              fontSize="11.5"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              {isRight ? (
                <>
                  <tspan fill="#FFFFFF" fontWeight="700">
                    {m.value}%
                  </tspan>
                  <tspan fill="#A1A1AA" fontWeight="500">
                    {' '}
                    {m.label}
                  </tspan>
                </>
              ) : (
                <>
                  <tspan fill="#A1A1AA" fontWeight="500">
                    {m.label}{' '}
                  </tspan>
                  <tspan fill="#FFFFFF" fontWeight="700">
                    {m.value}%
                  </tspan>
                </>
              )}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
