import { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';

const pickupIcon = L.divIcon({
  className: 'ecodrop-pickup-pin',
  html: `<div style="width:16px;height:16px;border-radius:9999px;background:#167956;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.28);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const courierIcon = L.divIcon({
  className: 'ecodrop-courier-pin',
  html: `<div style="width:20px;height:20px;border-radius:9999px;background:#0F5A3F;border:3px solid #C8EBD8;box-shadow:0 2px 8px rgba(15,90,63,0.45);"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function FitBounds({
  pickup,
  courier,
}: {
  pickup: [number, number];
  courier: [number, number] | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (courier) {
      map.fitBounds(L.latLngBounds([pickup, courier]), { padding: [36, 36], maxZoom: 15 });
    } else {
      map.setView(pickup, 15);
    }
  }, [map, pickup, courier]);
  return null;
}

export function CourierLiveMap({
  pickupLat,
  pickupLng,
  courierLat,
  courierLng,
  courierName,
}: {
  pickupLat: number;
  pickupLng: number;
  courierLat: number | null;
  courierLng: number | null;
  courierName?: string;
}) {
  const pickupPos: [number, number] = [pickupLat, pickupLng];
  const courierPos: [number, number] | null =
    courierLat != null && courierLng != null ? [courierLat, courierLng] : null;

  return (
    <div className="h-52 w-full overflow-hidden rounded-[16px] border border-border/70">
      <MapContainer
        center={pickupPos}
        zoom={14}
        scrollWheelZoom={false}
        className="h-full w-full z-0"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds pickup={pickupPos} courier={courierPos} />
        <Marker position={pickupPos} icon={pickupIcon}>
          <Popup>Lokasi Penjemputan Anda</Popup>
        </Marker>
        {courierPos && (
          <>
            <Marker position={courierPos} icon={courierIcon}>
              <Popup>{courierName ? `Kurir ${courierName}` : 'Posisi Kurir Live'}</Popup>
            </Marker>
            <Polyline
              positions={[courierPos, pickupPos]}
              pathOptions={{ color: '#167956', weight: 3, dashArray: '6 8', opacity: 0.8 }}
            />
          </>
        )}
      </MapContainer>
    </div>
  );
}
