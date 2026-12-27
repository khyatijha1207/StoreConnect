import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, ArrowRightLeft, Award, ShoppingCart, CheckCircle2, AlertCircle } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { EmptyState } from '../components/UIPrimitives';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatINR, formatUnitLabel } from '../utils/format';

export function ComparePage() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const { addToCart } = useCart();

  const initialQ = params.get('q') || '';
  const [query, setQuery] = useState(initialQ);
  const [comparisons, setComparisons] = useState([]);
  const [cartComparison, setCartComparison] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async (q = '') => {
    setLoading(true);
    try {
      const { data } = await api.get(`/products/compare${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      setComparisons(data.comparisons || []);
      if (user?.role === 'CUSTOMER') {
        const cartRes = await api.get('/products/compare-cart');
        setCartComparison(cartRes.data.storeComparisons || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(initialQ);
  }, [initialQ, user]);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="badge bg-harvest-100 text-brand-900 border border-harvest-200">
              <ArrowRightLeft className="h-3.5 w-3.5" /> Normalized Unit Engine
            </span>
            <h1 className="mt-2 text-3xl font-extrabold text-brand-950">Smart Price Comparison</h1>
            <p className="text-sm text-slate-500 mt-1">
              Compare the same grocery items side by side per kg, per litre, or per piece across approved stores.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setParams(query.trim() ? { q: query.trim() } : {});
            }}
            className="flex gap-2 w-full md:w-96"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Compare rice, tomato, milk..."
                className="input-field pl-10"
              />
            </div>
            <button type="submit" className="btn-primary shrink-0">Compare</button>
          </form>
        </div>

        {/* Cart Cost Per Store Comparison (for logged-in Customers with cart items) */}
        {cartComparison.length > 0 && (
          <div className="card p-6 border-brand-200 bg-gradient-to-br from-brand-50 to-white">
            <h2 className="text-lg font-extrabold text-brand-950 flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-brand-700" /> Your Cart Estimated Cost Across Stores
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Remember: you can compare freely across stores, then checkout from your single best-value store.
            </p>
            <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {cartComparison.map((s, idx) => (
                <div
                  key={s.shopId}
                  className={`rounded-2xl border p-4 bg-white ${
                    idx === 0 && s.completeMatch ? 'border-brand-600 ring-2 ring-brand-600/15' : 'border-cream-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-bold text-brand-950">{s.shopName}</h4>
                    {idx === 0 && s.completeMatch && (
                      <span className="badge bg-limeaccent-400 text-brand-950">Best Total</span>
                    )}
                  </div>
                  <p className="mt-2 font-display text-2xl font-extrabold text-brand-900">
                    {formatINR(s.estimatedTotal)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Subtotal {formatINR(s.estimatedSubtotal)} + Delivery {formatINR(s.deliveryFee)}
                  </p>
                  <p className="mt-2 text-xs font-semibold flex items-center gap-1">
                    {s.completeMatch ? (
                      <span className="text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> All {s.totalItems} items available
                      </span>
                    ) : (
                      <span className="text-amber-700 inline-flex items-center gap-1">
                        <AlertCircle className="h-3.5 w-3.5" /> {s.matchedCount}/{s.totalItems} matched
                      </span>
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Item-by-item comparisons */}
        {loading ? (
          <p className="text-center py-12 text-slate-500 text-sm">Comparing prices across approved stores...</p>
        ) : comparisons.length === 0 ? (
          <EmptyState
            icon={ArrowRightLeft}
            title="No matching products to compare"
            description="Try searching another staple, or wait until approved stores list matching products."
          />
        ) : (
          <div className="space-y-5">
            {comparisons.map((group) => (
              <div key={group.catalogKey} className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-cream-50 px-5 py-4 border-b border-cream-200">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">{group.category}</span>
                    <h3 className="text-lg font-extrabold text-brand-950">{group.name}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {group.maxSavingsPerBaseUnit > 0 && (
                      <span className="badge bg-limeaccent-400/30 text-brand-900 border border-limeaccent-500/40">
                        Save up to {formatINR(group.maxSavingsPerBaseUnit)} {group.baseUnitLabel}
                      </span>
                    )}
                    <span className="badge bg-white border border-cream-300 text-slate-700">
                      {group.storeCount} store{group.storeCount > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-cream-200">
                        <th className="px-5 py-3">Store</th>
                        <th className="px-4 py-3">Pack / Unit</th>
                        <th className="px-4 py-3">Listed Price</th>
                        <th className="px-4 py-3">Normalized Rate</th>
                        <th className="px-4 py-3">Stock</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream-100">
                      {group.offers.map((offer, i) => {
                        const isBest = i === 0 && offer.inStock;
                        return (
                          <tr key={offer.productId} className={isBest ? 'bg-brand-50/60' : 'bg-white'}>
                            <td className="px-5 py-3.5 font-bold text-brand-950">
                              <div className="flex items-center gap-2">
                                {isBest && <Award className="h-4 w-4 text-harvest-500 shrink-0" />}
                                <span>{offer.shopName}</span>
                                {isBest && <span className="badge bg-brand-800 text-white !text-[10px]">Lowest</span>}
                              </div>
                              <p className="text-xs font-normal text-slate-500">{offer.area}</p>
                            </td>
                            <td className="px-4 py-3.5 text-slate-700">{formatUnitLabel(offer.unitSize, offer.unit)}</td>
                            <td className="px-4 py-3.5 font-bold text-brand-950">{formatINR(offer.price)}</td>
                            <td className="px-4 py-3.5 font-semibold text-brand-800">
                              {formatINR(offer.normalizedPrice.pricePerBaseUnit)}{' '}
                              <span className="text-xs text-slate-500">{offer.normalizedPrice.label}</span>
                            </td>
                            <td className="px-4 py-3.5">
                              {offer.inStock ? (
                                <span className="badge bg-emerald-100 text-emerald-800">
                                  In stock ({offer.stock} {offer.unit})
                                </span>
                              ) : (
                                <span className="badge bg-red-100 text-red-700">Out of stock</span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                disabled={!offer.inStock}
                                onClick={() => addToCart(offer.productId, Number(offer.unitSize || 1))}
                                className="btn-primary !py-1.5 !px-3 !text-xs"
                              >
                                Add to Cart
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
