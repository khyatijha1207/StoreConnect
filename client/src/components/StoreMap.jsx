import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { Link } from 'react-router-dom';

// Custom clean green marker icon avoiding default asset path issues in Vite builds
const storeIcon = L.divIcon({
  className: 'custom-store-marker',
  html: `<div style="width:30px;height:30px;border-radius:9999px;background:#14532D;border:3px solid #FACC15;box-shadow:0 4px 12px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:13px;">S</div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

export function StoreMap({ shops = [], center = [12.9716, 77.6412], height = '320px' }) {
  const validShops = shops.filter(
    (s) => Array.isArray(s.location?.coordinates) && s.location.coordinates.length === 2
  );
  const mapCenter =
    validShops.length > 0
      ? [validShops[0].location.coordinates[1], validShops[0].location.coordinates[0]]
      : center;

  return (
    <div className="overflow-hidden rounded-2xl border border-cream-300 shadow-soft" style={{ height }}>
      <MapContainer center={mapCenter} zoom={13} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {validShops.map((shop) => {
          const [lng, lat] = shop.location.coordinates;
          return (
            <Marker key={shop._id} position={[lat, lng]} icon={storeIcon}>
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-brand-950">{shop.shopName}</p>
                  <p className="text-slate-600">{shop.address?.area || shop.address?.line1}</p>
                  <p className="mt-1 text-brand-700 font-semibold">
                    {shop.isOpen ? 'Open Now' : 'Closed'} · {shop.avgDeliveryMins || 25} mins
                  </p>
                  <Link
                    to={`/shops/${shop._id}`}
                    className="mt-1.5 inline-block font-bold text-brand-800 underline"
                  >
                    Browse Store →
                  </Link>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
