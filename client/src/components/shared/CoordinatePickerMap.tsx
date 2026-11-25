import { useEffect } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import {
  CARTODB_ATTRIBUTION,
  CARTODB_POSITRON_URL,
  createUserPinIcon,
  DEFAULT_MAP_CENTER,
} from '@/lib/leaflet';

interface CoordinatePickerMapProps {
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
  heightClass?: string;
}

function ClickHandler({ onChange }: { onChange: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      const nextLat = Math.round(e.latlng.lat * 100000) / 100000;
      const nextLng = Math.round(e.latlng.lng * 100000) / 100000;
      onChange(nextLat, nextLng);
    },
  });
  return null;
}

function RecenterOnCoords({ lat, lng }: { lat: number | null; lng: number | null }) {
  const map = useMap();
  useEffect(() => {
    if (lat !== null && lng !== null) {
      map.setView([lat, lng], Math.max(map.getZoom(), 14), { animate: true });
    }
  }, [lat, lng, map]);
  return null;
}

export function CoordinatePickerMap({
  lat,
  lng,
  onChange,
  heightClass = 'h-56',
}: CoordinatePickerMapProps) {
  const center: [number, number] = lat !== null && lng !== null ? [lat, lng] : DEFAULT_MAP_CENTER;
  const userIcon = createUserPinIcon();

  return (
    <div className={`overflow-hidden rounded-xl border border-border ${heightClass}`}>
      <MapContainer center={center} zoom={13} className="h-full w-full" scrollWheelZoom>
        <TileLayer url={CARTODB_POSITRON_URL} attribution={CARTODB_ATTRIBUTION} />
        <ClickHandler onChange={onChange} />
        <RecenterOnCoords lat={lat} lng={lng} />
        {lat !== null && lng !== null && <Marker position={[lat, lng]} icon={userIcon} />}
      </MapContainer>
    </div>
  );
}
