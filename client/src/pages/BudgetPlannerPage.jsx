import { useState, useEffect } from 'react';
import { Sparkles, Wallet, ShoppingCart, CheckCircle2, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import { PublicLayout } from '../layouts/PublicLayout';
import { api, getErrorMessage } from '../services/api';
import { useCart } from '../context/CartContext';
import { formatINR, formatUnitLabel } from '../utils/format';

export function BudgetPlannerPage() {
  const { addToCart } = useCart();
  const [budget, setBudget] = useState(1000);
  const [categories, setCategories] = useState([]);
  const [selectedCats, setSelectedCats] = useState([]);
  const [result, setResult] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/shops/categories').then(({ data }) => setCategories(data.categories || [])).catch(() => {});
    api.get('/ai/status').then(({ data }) => setAiStatus(data.aiService)).catch(() => {});
  }, []);

  const toggleCategory = (name) => {
    setSelectedCats((prev) =>
      prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]
    );
  };

  const generatePlan = async (e) => {
    e.preventDefault();
    if (!budget || Number(budget) <= 0) {
      toast.error('Please enter a valid positive budget.');
      return;
    }
    try {
      setLoading(true);
      const { data } = await api.post('/ai/budget-assistant', {
        budget: Number(budget),
        preferredCategories: selectedCats,
      });
      setResult(data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-8">
        <div className="rounded-3xl bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 p-8 sm:p-10 text-white shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="badge bg-harvest-400 text-brand-950">
              <Sparkles className="h-3.5 w-3.5" /> AI Budget Assistant
            </span>
            {aiStatus && (
              <span className={`badge ${aiStatus.available ? 'bg-limeaccent-400/20 text-limeaccent-300 border border-limeaccent-400/30' : 'bg-white/10 text-brand-100'}`}>
                {aiStatus.available ? 'Python FastAPI ML Online' : 'Local Fallback Active (Resilient)'}
              </span>
            )}
          </div>
          <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold">Build a Smart Grocery List Within Your Budget</h1>
          <p className="mt-2 text-sm text-brand-100/80 max-w-2xl">
            Enter your target budget and preferred aisles. StoreConnect optimizes a practical, balanced grocery list using real catalog prices and available stock — strictly guaranteed never to exceed your budget.
          </p>

          <form onSubmit={generatePlan} className="mt-6 space-y-5">
            <div className="grid sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-brand-200 mb-1.5">
                  Target Budget (₹)
                </label>
                <div className="relative">
                  <Wallet className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-brand-700" />
                  <input
                    type="number"
                    min="50"
                    max="100000"
                    step="50"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="w-full rounded-xl bg-white py-3 pl-10 pr-4 text-lg font-extrabold text-brand-950 focus:outline-none focus:ring-2 focus:ring-harvest-400"
                  />
                </div>
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-2">
                {[300, 500, 1000, 1500, 2500].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setBudget(preset)}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      Number(budget) === preset
                        ? 'bg-harvest-400 text-brand-950'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    ₹{preset}
                  </button>
                ))}
              </div>
            </div>

            {categories.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-200 mb-2">
                  Prioritize Categories (optional)
                </p>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const active = selectedCats.includes(cat.name);
                    return (
                      <button
                        key={cat._id}
                        type="button"
                        onClick={() => toggleCategory(cat.name)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-limeaccent-400 text-brand-950 font-bold'
                            : 'bg-white/10 text-brand-100 hover:bg-white/20'
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-accent !px-8 !py-3">
              <Sparkles className="h-4 w-4" />
              {loading ? 'Optimizing Grocery Basket...' : 'Generate Budget List'}
            </button>
          </form>
        </div>

        {result && (
          <div className="card p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cream-200 pb-5">
              <div>
                <span className="badge bg-emerald-100 text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Budget Validated ({result.source})
                </span>
                <h2 className="mt-2 text-2xl font-extrabold text-brand-950">
                  Recommended Shopping List ({result.items?.length || 0} items)
                </h2>
              </div>
              <div className="flex gap-4">
                <div className="rounded-2xl bg-brand-50 border border-brand-100 px-4 py-2.5 text-right">
                  <p className="text-[11px] font-bold uppercase text-brand-700">Estimated Total</p>
                  <p className="font-display text-xl font-extrabold text-brand-950">{formatINR(result.estimated_total)}</p>
                </div>
                <div className="rounded-2xl bg-lime-50 border border-lime-200 px-4 py-2.5 text-right">
                  <p className="text-[11px] font-bold uppercase text-lime-700">Saved / Remaining</p>
                  <p className="font-display text-xl font-extrabold text-lime-800">{formatINR(result.remaining_budget)}</p>
                </div>
              </div>
            </div>

            {result.note && (
              <p className="text-xs text-slate-500 flex items-center gap-1.5 bg-cream-50 rounded-xl px-3.5 py-2">
                <Info className="h-3.5 w-3.5 shrink-0" /> {result.note}
              </p>
            )}

            {result.items?.length === 0 ? (
              <p className="text-center py-8 text-slate-500 text-sm">
                No in-stock products fit inside ₹{budget}. Try a higher budget or wait for stores to list items.
              </p>
            ) : (
              <div className="divide-y divide-cream-100">
                {result.items.map((item) => (
                  <div key={item.product_id} className="py-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h4 className="font-bold text-brand-950">{item.name}</h4>
                      <p className="text-xs text-slate-500">
                        {item.category} · {item.shop_name} · {formatUnitLabel(item.unit_size, item.unit)}
                      </p>
                      <p className="text-[11px] font-medium text-brand-700 mt-0.5">{item.reason}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-display text-lg font-extrabold text-brand-900">
                        {formatINR(item.line_total)}
                      </span>
                      <button
                        onClick={() => addToCart(item.product_id, Number(item.unit_size || 1))}
                        className="btn-secondary !py-1.5 !px-3 !text-xs"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" /> Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
