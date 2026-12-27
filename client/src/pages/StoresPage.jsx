import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Search, Star, Clock, Store } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { StoreMap } from '../components/StoreMap';
import { EmptyState } from '../components/UIPrimitives';
import { api } from '../services/api';
import { formatINR } from '../utils/format';

export function StoresPage() {
  const [shops, setShops] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadShops = async (q = '') => {
    setLoading(true);
    try {
      const { data } = await api.get(`/shops/public${q ? `?search=${encodeURIComponent(q)}` : ''}`);
      setShops(data.shops || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShops();
  }, []);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-extrabold text-brand-950">Nearby Approved Stores</h1>
            <p className="text-sm text-slate-500 mt-1">
              Explore admin-verified Kirana stores mapped with OpenStreetMap & Leaflet.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadShops(search.trim());
            }}
            className="flex gap-2 w-full md:w-80"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search store or area..."
                className="input-field pl-10"
              />
            </div>
            <button type="submit" className="btn-primary shrink-0">Find</button>
          </form>
        </div>

        <div className="mb-8">
          <StoreMap shops={shops} height="360px" />
        </div>

        {loading ? (
          <p className="text-center py-10 text-slate-500 text-sm">Loading nearby stores...</p>
        ) : shops.length === 0 ? (
          <EmptyState
            icon={Store}
            title="No approved stores found"
            description="Once Super Admin approves Kirana stores in your neighborhood, they will appear on the map and list here."
          />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {shops.map((shop) => (
              <Link
                key={shop._id}
                to={`/shops/${shop._id}`}
                className="card overflow-hidden transition hover:-translate-y-0.5 hover:shadow-card group flex flex-col"
              >
                <div className="h-36 bg-gradient-to-br from-brand-900 to-brand-700 relative p-5 flex flex-col justify-between text-white">
                  <div className="flex items-center justify-between">
                    <span className={`badge ${shop.isOpen ? 'bg-limeaccent-400 text-brand-950' : 'bg-white/20 text-white'}`}>
                      {shop.isOpen ? 'Open Now' : 'Closed'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-950/60 px-2.5 py-0.5 text-xs font-bold text-harvest-300">
                      <Star className="h-3 w-3 fill-harvest-400" /> {shop.ratingAverage || 'New'}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-extrabold truncate">{shop.shopName}</h3>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-xs text-slate-600 flex items-start gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-brand-700 shrink-0 mt-0.5" />
                    <span>{shop.address?.line1}, {shop.address?.area} {shop.address?.city}</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-2 line-clamp-2">{shop.description || 'Verified neighborhood grocery partner.'}</p>
                  <div className="mt-auto pt-4 flex items-center justify-between text-xs font-semibold text-slate-600 border-t border-cream-200">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-brand-700" /> {shop.avgDeliveryMins || 25} mins
                    </span>
                    <span>Delivery: {shop.deliveryFee > 0 ? formatINR(shop.deliveryFee) : 'Free'}</span>
                    <span className="text-brand-800 font-bold">{shop.productCount || 0} items →</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
