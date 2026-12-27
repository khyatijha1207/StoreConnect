import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Scale, Store, Plus, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { ProductCard } from '../components/ProductCard';
import { api } from '../services/api';
import { useCart } from '../context/CartContext';
import { formatINR, formatUnitLabel, resolveImageUrl } from '../utils/format';

export function ProductDetailPage() {
  const { id } = useParams();
  const { addToCart } = useCart();
  const [data, setData] = useState(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/products/${id}`)
      .then((res) => {
        setData(res.data);
        setQty(Number(res.data.product?.unitSize || 1));
      })
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-6xl px-4 py-16 text-center text-slate-500">Loading product details...</div>
      </PublicLayout>
    );
  }

  if (!data?.product) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16 text-center">
          <p className="font-bold text-lg text-brand-950">Product not found</p>
          <Link to="/shop" className="btn-primary mt-4">Back to Browse</Link>
        </div>
      </PublicLayout>
    );
  }

  const { product, priceComparison = [], alternatives } = data;
  const inStock = product.stock > 0 && product.isAvailable;

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-10">
        <Link to="/shop" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-800 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Groceries
        </Link>

        <div className="card p-6 sm:p-8 grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 aspect-square overflow-hidden rounded-2xl bg-cream-200/70">
            <img
              src={resolveImageUrl(product.image || product.categoryId?.image)}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge bg-brand-50 text-brand-800 border border-brand-100">
                {product.categoryId?.name}
              </span>
              {product.isWeighable && (
                <span className="badge bg-amber-100 text-amber-800 border border-amber-200">
                  <Scale className="h-3 w-3" /> Actual-weight billed
                </span>
              )}
              {inStock ? (
                <span className="badge bg-emerald-100 text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" /> {product.stock} {product.unit} available
                </span>
              ) : (
                <span className="badge bg-red-100 text-red-700">
                  <AlertCircle className="h-3 w-3" /> Out of Stock
                </span>
              )}
            </div>

            <div>
              <h1 className="text-3xl font-extrabold text-brand-950">{product.name}</h1>
              <p className="text-sm text-slate-500 mt-1">
                Brand: <span className="font-semibold text-slate-700">{product.brand}</span> · Sold by{' '}
                <Link to={`/shops/${product.shopId?._id}`} className="font-bold text-brand-800 hover:underline inline-flex items-center gap-1">
                  <Store className="h-3.5 w-3.5" /> {product.shopId?.shopName}
                </Link>
              </p>
            </div>

            <div className="rounded-2xl bg-cream-50 border border-cream-200 p-4 flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <p className="font-display text-3xl font-extrabold text-brand-900">
                  {formatINR(product.price)}{' '}
                  <span className="text-sm font-semibold text-slate-500">
                    / {formatUnitLabel(product.unitSize, product.unit)}
                  </span>
                </p>
                {product.normalizedPrice && (
                  <p className="text-xs text-slate-500 mt-1">
                    Normalized rate: {formatINR(product.normalizedPrice.pricePerBaseUnit)} {product.normalizedPrice.label}
                  </p>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              {product.description || 'Fresh quality grocery essential sourced directly from your trusted neighborhood store.'}
            </p>

            {product.isWeighable && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900">
                <strong>Flexible Quantity Billing:</strong> Because this item is sold by weight, the shopkeeper will weigh your exact pack and send you a revised final bill for approval before delivery.
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="flex items-center gap-2 rounded-xl border border-cream-300 bg-white px-3 py-2">
                <span className="text-xs font-semibold text-slate-500">Qty ({product.unit})</span>
                <input
                  type="number"
                  min={product.unit === 'g' || product.unit === 'ml' ? 50 : 0.25}
                  step={product.unit === 'g' || product.unit === 'ml' ? 50 : 0.5}
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value))}
                  className="w-20 text-sm font-bold text-brand-950 focus:outline-none text-right"
                />
              </div>
              <button
                disabled={!inStock}
                onClick={() => addToCart(product._id, qty)}
                className="btn-primary !py-3 !px-7"
              >
                <Plus className="h-4 w-4" /> Add to Cart
              </button>
            </div>
          </div>
        </div>

        {/* Cross-Store Price Comparison Table */}
        {priceComparison.length > 1 && (
          <div className="card p-6">
            <h2 className="text-xl font-extrabold text-brand-950 mb-4">Compare This Item Across Local Stores</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {priceComparison.map((offer, i) => (
                <div
                  key={offer._id}
                  className={`rounded-2xl border p-4 ${i === 0 ? 'border-brand-600 bg-brand-50/60' : 'border-cream-200 bg-white'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-brand-950">{offer.shopId?.shopName}</span>
                    {i === 0 && <span className="badge bg-brand-800 text-white">Lowest</span>}
                  </div>
                  <p className="mt-2 font-display text-xl font-extrabold text-brand-900">
                    {formatINR(offer.price)} <span className="text-xs font-normal text-slate-500">/ {formatUnitLabel(offer.unitSize, offer.unit)}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatINR(offer.normalizedPrice.pricePerBaseUnit)} {offer.normalizedPrice.label}
                  </p>
                  <button
                    disabled={offer.stock <= 0}
                    onClick={() => addToCart(offer._id, Number(offer.unitSize || 1))}
                    className="btn-secondary mt-3 w-full !py-1.5 !text-xs"
                  >
                    Add from this store
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI Alternative Product Suggestions */}
        {alternatives?.alternatives?.length > 0 && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-limeaccent-600">
                  <Sparkles className="h-3.5 w-3.5" /> AI Alternative Suggestions ({alternatives.source})
                </p>
                <h2 className="text-2xl font-extrabold text-brand-950 mt-0.5">Similar In-Stock Options</h2>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {alternatives.alternatives.map((alt) => (
                <div key={alt.product_id} className="space-y-1.5">
                  <ProductCard product={alt.product} />
                  <p className="text-[11px] font-medium text-brand-800 px-1">{alt.reason}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
