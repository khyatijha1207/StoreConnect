import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, ShoppingBag } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { ProductCard } from '../components/ProductCard';
import { SkeletonCard, EmptyState } from '../components/UIPrimitives';
import { api } from '../services/api';

export function BrowsePage() {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const search = params.get('search') || '';
  const categoryId = params.get('categoryId') || '';
  const sort = params.get('sort') || '';
  const inStock = params.get('inStock') === 'true';
  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    api.get('/shops/categories').then(({ data }) => setCategories(data.categories || [])).catch(() => {});
  }, []);

  useEffect(() => {
    setSearchInput(search);
    setLoading(true);
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (categoryId) qs.set('categoryId', categoryId);
    if (sort) qs.set('sort', sort);
    if (inStock) qs.set('inStock', 'true');
    qs.set('limit', '48');

    api
      .get(`/products?${qs.toString()}`)
      .then(({ data }) => setProducts(data.products || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [search, categoryId, sort, inStock]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-extrabold text-brand-950">Browse Groceries</h1>
            <p className="text-sm text-slate-500 mt-1">
              Explore live inventory across all approved StoreConnect neighborhood stores.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParam('search', searchInput.trim());
            }}
            className="flex gap-2 w-full md:w-96"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search products or brands..."
                className="input-field pl-10"
              />
            </div>
            <button type="submit" className="btn-primary shrink-0">Go</button>
          </form>
        </div>

        {/* Category pills & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-cream-200">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => updateParam('categoryId', '')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                !categoryId ? 'bg-brand-800 text-white' : 'bg-white text-slate-700 border border-cream-300 hover:bg-brand-50'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                onClick={() => updateParam('categoryId', cat._id)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  categoryId === cat._id
                    ? 'bg-brand-800 text-white'
                    : 'bg-white text-slate-700 border border-cream-300 hover:bg-brand-50'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => updateParam('inStock', e.target.checked ? 'true' : '')}
                className="rounded border-cream-300 text-brand-800 focus:ring-brand-700"
              />
              In stock only
            </label>
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
              <select
                value={sort}
                onChange={(e) => updateParam('sort', e.target.value)}
                className="rounded-xl border border-cream-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none"
              >
                <option value="">Popular</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="newest">Newest</option>
                <option value="name">Name A–Z</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonCard key={i} rows={3} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No groceries found"
            description="Try adjusting your search or category filters, or check back once stores list more products."
            action={
              <button onClick={() => setParams({})} className="btn-secondary">
                Clear Filters
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {products.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
