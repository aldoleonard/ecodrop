import L from 'leaflet';
import { CapacityStatus } from '@/types/spatial';

export const MAP_TILE_URL =
  import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export const MAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Backward-compatible aliases used across map components
export const CARTODB_POSITRON_URL = MAP_TILE_URL;
export const CARTODB_ATTRIBUTION = MAP_ATTRIBUTION;

// Pusat Kota Bandung (sekitar Gedung Sate / Alun-Alun Bandung)
export const DEFAULT_MAP_CENTER: [number, number] = [-6.9125, 107.6155];

const CAPACITY_MARKER_STYLE: Record<CapacityStatus, { fill: string; symbol: string }> = {
  AVAILABLE: {
    fill: '#167956',
    symbol: '<path d="M12.5 16.5l2.5 2.5 5-5.5" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  NEAR_FULL: {
    fill: '#7C4106',
    symbol: '<path d="M16 11.5v5.5M16 20.5h.01" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>',
  },
  FULL: {
    fill: '#8F1D36',
    symbol: '<path d="M13 13l6 6M19 13l-6 6" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>',
  },
};

export function createDropPointIcon(status: CapacityStatus, selected = false): L.DivIcon {
  const style = CAPACITY_MARKER_STYLE[status];
  const scale = selected ? 1.22 : 1;
  // Precision teardrop halo & soft ground anchor shadow (replaces misaligned circle ring)
  const selectedHalo = selected
    ? `<ellipse cx="16" cy="39" rx="7" ry="2.6" fill="${style.fill}" fill-opacity="0.28"/>
       <path d="M16 2C8.82 2 3 7.82 3 15c0 9.4 13 23 13 23s13-13.6 13-23C29 7.82 23.18 2 16 2z" fill="none" stroke="${style.fill}" stroke-opacity="0.32" stroke-width="6" stroke-linejoin="round"/>`
    : '';

  return L.divIcon({
    className: 'ecodrop-custom-pin',
    iconSize: [38, 46],
    iconAnchor: [19, 41],
    popupAnchor: [0, -38],
    html: `<svg width="38" height="46" viewBox="-3 -3 38 46" style="transform:scale(${scale});transform-origin:19px 41px;display:block;overflow:visible;" xmlns="http://www.w3.org/2000/svg">
      ${selectedHalo}
      <path d="M16 2C8.82 2 3 7.82 3 15c0 9.4 13 23 13 23s13-13.6 13-23C29 7.82 23.18 2 16 2z" fill="${style.fill}" stroke="#FFFFFF" stroke-width="${selected ? '2.6' : '2'}" stroke-linejoin="round"/>
      ${style.symbol}
    </svg>`,
  });
}

export function createUserPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'ecodrop-user-pin',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<svg width="28" height="28" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <circle cx="14" cy="14" r="12" fill="rgba(22,121,86,0.22)"/>
      <circle cx="14" cy="14" r="6.5" fill="#167956" stroke="#FFFFFF" stroke-width="2.5"/>
    </svg>`,
  });
}
