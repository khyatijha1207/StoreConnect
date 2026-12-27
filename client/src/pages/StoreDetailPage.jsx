import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MapPin, Clock, Phone, Star, ArrowLeft, ShoppingBag } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { ProductCard } from '../components/ProductCard';
import { EmptyState } from '../components/UIPrimitives';
import { api } from '../services/api';
import { formatINR } from '../utils/format';

export function StoreDetailPage() {
  const { id } = useParams();
  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/shops/public/${id}`)
      .then(({ data }) => {
        setShop(data.shop);
        setProducts(data.products || []);
        setReviews(data.reviews || []);
      })
      .catch(() => setShop(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-7xl px-4 py-16 text-center text-slate-500">Loading store...</div>
      </PublicLayout>
    );
  }

  if (!shop) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-12">
          <EmptyState
            title="Store not found"
            description="This store may be awaiting approval or unavailable."
            action={<Link to="/stores" className="btn-primary">Back to Stores</Link>}
          />
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
        <Link to="/stores" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-800 hover:underline">
          <ArrowLeft className="h-4 w-4" /> All Stores
        </Link>

        {/* Store Header Banner */}
        <div className="rounded-3xl bg-brand-950 text-white p-7 sm:p-10 shadow-card flex flex-col lg:flex-row justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`badge ${shop.isOpen ? 'bg-limeaccent-400 text-brand-950' : 'bg-white/20 text-white'}`}>
                {shop.isOpen ? 'Open Now' : 'Closed'}
              </span>
              <span className="badge bg-white/10 text-harvest-300">
                <Star className="h-3.5 w-3.5 fill-harvest-400" /> {shop.ratingAverage || 'New'} ({shop.ratingCount || 0} reviews)
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold">{shop.shopName}</h1>
            <p className="text-sm text-brand-100/80">{shop.description || 'Verified neighborhood Kirana store on StoreConnect.'}</p>
            <div className="flex flex-wrap gap-5 pt-2 text-xs text-brand-100/80">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-limeaccent-400" /> {shop.address?.line1}, {shop.address?.area}, {shop.address?.city}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-harvest-400" /> {shop.openingHours}
              </span>
              {shop.contactDetails?.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-4 w-4 text-limeaccent-400" /> {shop.contactDetails.phone}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-3 shrink-0 lg:w-56">
            <div className="rounded-2xl bg-white/10 p-3.5">
              <p className="text-[11px] uppercase text-brand-100/60 font-semibold">Delivery Time</p>
              <p className="font-display text-lg font-extrabold">{shop.avgDeliveryMins || 25} mins</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3.5">
              <p className="text-[11px] uppercase text-brand-100/60 font-semibold">Delivery Fee</p>
              <p className="font-display text-lg font-extrabold">{shop.deliveryFee > 0 ? formatINR(shop.deliveryFee) : 'FREE'}</p>
            </div>
          </div>
        </div>

        {/* Store Products */}
        <div>
          <h2 className="text-2xl font-extrabold text-brand-950 mb-5">Available Products ({products.length})</h2>
          {products.length === 0 ? (
            <EmptyState icon={ShoppingBag} title="No products listed yet" description="Check back soon for fresh stock from this store." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {products.map((p) => (
                <ProductCard key={p._id} product={{ ...p, shopId: shop }} />
              ))}
            </div>
          )}
        </div>

        {/* Customer Reviews */}
        {reviews.length > 0 && (
          <div className="card p-6">
            <h3 className="text-xl font-extrabold text-brand-950 mb-4">Customer Reviews</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {reviews.map((r) => (
                <div key={r._id} className="rounded-xl border border-cream-200 bg-cream-50/70 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-brand-950">{r.customerId?.name || 'Customer'}</span>
                    <span className="text-xs font-bold text-amber-600 inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-amber-400" /> {r.rating}/5
                    </span>
                  </div>
                  {r.comment && <p className="mt-1.5 text-sm text-slate-600">{r.comment}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
