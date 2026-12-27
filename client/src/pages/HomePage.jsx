import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  MapPin,
  ArrowRight,
  Sparkles,
  Scale,
  ShieldCheck,
  Truck,
  ArrowRightLeft,
  Star,
  Store,
  Clock,
  CheckCircle2,
  Wallet,
} from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { ProductCard } from '../components/ProductCard';
import { StoreMap } from '../components/StoreMap';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatINR, resolveImageUrl } from '../utils/format';

const FALLBACK_CATEGORIES = [
  { _id: 'c1', name: 'Fresh Vegetables', slug: 'fresh-vegetables', image: '/images/cat-vegetables.jpg' },
  { _id: 'c2', name: 'Seasonal Fruits', slug: 'seasonal-fruits', image: '/images/cat-fruits.jpg' },
  { _id: 'c3', name: 'Dairy & Eggs', slug: 'dairy-eggs', image: '/images/cat-dairy.jpg' },
  { _id: 'c4', name: 'Rice, Dal & Atta', slug: 'rice-dal-atta', image: '/images/cat-grains.jpg' },
  { _id: 'c5', name: 'Oils & Spices', slug: 'oils-spices', image: '/images/cat-spices.jpg' },
  { _id: 'c6', name: 'Snacks & Beverages', slug: 'snacks-beverages', image: '/images/cat-snacks.jpg' },
];

export function HomePage() {
  const navigate = useNavigate();
  const { selectedLocation } = useAuth();
  const [heroSearch, setHeroSearch] = useState('');
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [shops, setShops] = useState([]);
  const [products, setProducts] = useState([]);
  const [comparisons, setComparisons] = useState([]);
  const [aiRecs, setAiRecs] = useState([]);

  useEffect(() => {
    Promise.allSettled([
      api.get('/shops/categories'),
      api.get('/shops/public'),
      api.get('/products?limit=8'),
      api.get('/products/compare?limit=4'),
      api.get('/ai/recommendations?limit=4'),
    ]).then(([catRes, shopRes, prodRes, compRes, aiRes]) => {
      if (catRes.status === 'fulfilled' && catRes.value.data.categories?.length) {
        setCategories(catRes.value.data.categories);
      }
      if (shopRes.status === 'fulfilled') setShops(shopRes.value.data.shops || []);
      if (prodRes.status === 'fulfilled') setProducts(prodRes.value.data.products || []);
      if (compRes.status === 'fulfilled') setComparisons(compRes.value.data.comparisons || []);
      if (aiRes.status === 'fulfilled') setAiRecs(aiRes.value.data.recommendations || []);
    });
  }, []);

  const submitSearch = (e) => {
    e.preventDefault();
    navigate(`/shop${heroSearch.trim() ? `?search=${encodeURIComponent(heroSearch.trim())}` : ''}`);
  };

  return (
    <PublicLayout>
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-brand-950 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.22),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(250,204,21,0.12),transparent_40%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-harvest-400 backdrop-blur-sm">
              <MapPin className="h-3.5 w-3.5" /> Delivering across {selectedLocation}
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight leading-[1.08]">
              Your Local Stores,{' '}
              <span className="text-limeaccent-400">Just One Click</span> Away.
            </h1>
            <p className="text-base sm:text-lg text-brand-100/85 max-w-xl leading-relaxed">
              Discover trusted neighborhood Kirana stores, compare live grocery prices side by side, approve exact-weight bills, and plan smarter baskets with AI.
            </p>

            {/* Hero search */}
            <form
              onSubmit={submitSearch}
              className="flex flex-col sm:flex-row gap-2.5 bg-white p-2 rounded-2xl shadow-2xl max-w-xl"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="absolute left-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search fresh tomatoes, basmati rice, dairy..."
                  className="w-full rounded-xl py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <button type="submit" className="btn-accent !rounded-xl shrink-0">
                Search Groceries <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Quick trust metrics */}
            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs sm:text-sm font-medium text-brand-100/85">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-limeaccent-400" /> Admin-Verified Stores
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Scale className="h-4 w-4 text-harvest-400" /> Actual-Weight Billing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-limeaccent-400" /> AI Budget Planner
              </span>
            </div>
          </motion.div>

          {/* Editorial Grocery Bento Grid using local studio images */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-6 grid grid-cols-2 gap-4"
          >
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-3xl bg-cream-200 shadow-2xl aspect-square">
                <img src="/images/cat-vegetables.jpg" alt="Fresh organic vegetables" className="h-full w-full object-cover" />
                <div className="absolute bottom-3 left-3 rounded-xl bg-brand-950/85 px-3 py-1.5 backdrop-blur-sm">
                  <p className="text-[11px] font-bold text-harvest-400">Daily Farm Picks</p>
                  <p className="text-xs font-semibold text-white">Fresh Vegetables</p>
                </div>
              </div>
              <div className="rounded-3xl bg-limeaccent-500 p-5 text-brand-950 shadow-glow">
                <p className="text-xs font-bold uppercase tracking-wider opacity-80">Smart Savings</p>
                <p className="mt-1 font-display text-2xl font-extrabold">Compare Live</p>
                <p className="text-xs font-medium mt-1 opacity-85">Normalized ₹/kg & ₹/L pricing across approved stores.</p>
              </div>
            </div>
            <div className="space-y-4 pt-6">
              <div className="rounded-3xl bg-harvest-400 p-5 text-brand-950 shadow-xl">
                <p className="text-xs font-bold uppercase tracking-wider opacity-80">Fair Kirana Promise</p>
                <p className="mt-1 font-display text-2xl font-extrabold">Pay Exact Weight</p>
                <p className="text-xs font-medium mt-1 opacity-85">Approve revised bills before delivery ever leaves.</p>
              </div>
              <div className="relative overflow-hidden rounded-3xl bg-cream-200 shadow-2xl aspect-square">
                <img src="/images/cat-fruits.jpg" alt="Ripe seasonal fruits" className="h-full w-full object-cover" />
                <div className="absolute bottom-3 left-3 rounded-xl bg-brand-950/85 px-3 py-1.5 backdrop-blur-sm">
                  <p className="text-[11px] font-bold text-limeaccent-400">Handpicked Quality</p>
                  <p className="text-xs font-semibold text-white">Seasonal Fruits</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. CATEGORIES */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="flex items-end justify-between gap-4 mb-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Shop by Aisle</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-brand-950">
              Fresh Grocery Categories
            </h2>
          </div>
          <Link to="/shop" className="text-sm font-bold text-brand-800 hover:underline inline-flex items-center gap-1">
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {categories.map((cat) => (
            <Link
              key={cat._id}
              to={cat._id.startsWith('c') ? `/shop?search=${encodeURIComponent(cat.name.split(' ')[0])}` : `/shop?categoryId=${cat._id}`}
              className="group card overflow-hidden text-center transition hover:-translate-y-1 hover:shadow-card"
            >
              <div className="aspect-square overflow-hidden bg-cream-200/70">
                <img
                  src={resolveImageUrl(cat.image)}
                  alt={cat.name}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              </div>
              <p className="px-2.5 py-3 text-xs sm:text-sm font-bold text-brand-950 group-hover:text-brand-700">
                {cat.name}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. PROMOTIONAL BANNERS */}
      <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 grid md:grid-cols-2 gap-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 to-brand-950 p-7 sm:p-8 text-white shadow-card">
          <div className="relative z-10 max-w-sm">
            <span className="badge bg-harvest-400 text-brand-950">Smart Feature</span>
            <h3 className="mt-3 text-2xl font-extrabold">AI Budget Grocery Planner</h3>
            <p className="mt-2 text-sm text-brand-100/80">
              Enter a budget like ₹1,000 and let our Python ML engine build a balanced basket strictly within your limit using live store stock.
            </p>
            <Link to="/budget-ai" className="btn-accent mt-5">
              <Sparkles className="h-4 w-4" /> Plan My Basket
            </Link>
          </div>
          <img
            src="/images/cat-grains.jpg"
            alt="Grains and staples"
            className="hidden sm:block absolute -right-8 -bottom-8 h-48 w-48 rounded-full object-cover border-4 border-brand-700/60 shadow-2xl"
          />
        </div>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-harvest-400 to-amber-300 p-7 sm:p-8 text-brand-950 shadow-card">
          <div className="relative z-10 max-w-sm">
            <span className="badge bg-brand-950 text-white">Price Intelligence</span>
            <h3 className="mt-3 text-2xl font-extrabold">Cross-Store Price Compare</h3>
            <p className="mt-2 text-sm text-brand-950/80">
              See which approved neighborhood Kirana offers the lowest price per kg, per litre, or for your entire shopping cart.
            </p>
            <Link to="/compare" className="btn-primary mt-5">
              <ArrowRightLeft className="h-4 w-4" /> Compare Prices
            </Link>
          </div>
          <img
            src="/images/cat-spices.jpg"
            alt="Spices and oils"
            className="hidden sm:block absolute -right-8 -bottom-8 h-48 w-48 rounded-full object-cover border-4 border-white/70 shadow-2xl"
          />
        </div>
      </section>

      {/* 4. NEARBY APPROVED STORES */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex items-end justify-between gap-4 mb-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Trusted Neighborhoods</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-brand-950">
              Nearby Approved Kirana Stores
            </h2>
          </div>
          <Link to="/stores" className="text-sm font-bold text-brand-800 hover:underline inline-flex items-center gap-1">
            Explore Map <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {shops.length > 0 ? (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
              {shops.slice(0, 4).map((s) => (
                <Link key={s._id} to={`/shops/${s._id}`} className="card p-5 transition hover:shadow-card group">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-800 border border-brand-100">
                      <Store className="h-6 w-6" />
                    </div>
                    <span className={`badge ${s.isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                      {s.isOpen ? 'Open Now' : 'Closed'}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-extrabold text-brand-950 group-hover:text-brand-700">
                    {s.shopName}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {s.address?.area || s.address?.line1}, {s.address?.city}
                  </p>
                  <div className="mt-4 pt-3 border-t border-cream-200 flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span className="inline-flex items-center gap-1 text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-400" /> {s.ratingAverage || 'New'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-brand-700" /> {s.avgDeliveryMins || 25} mins
                    </span>
                    <span>{s.productCount || 0} items</span>
                  </div>
                </Link>
              ))}
            </div>
            <div className="lg:col-span-5">
              <StoreMap shops={shops} height="330px" />
            </div>
          </div>
        ) : (
          <div className="card p-8 flex flex-col sm:flex-row items-center justify-between gap-6 bg-white">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-800 shrink-0">
                <Store className="h-7 w-7" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-brand-950">Stores are onboarding via Super Admin</h3>
                <p className="text-sm text-slate-500 mt-0.5">
                  Once the Super Admin approves local Kirana stores, they will appear right here with live inventory and maps.
                </p>
              </div>
            </div>
            <Link to="/login" className="btn-primary shrink-0">Sign In to Portal</Link>
          </div>
        )}
      </section>

      {/* 5. POPULAR PRODUCTS */}
      {products.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="flex items-end justify-between gap-4 mb-7">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Customer Favorites</p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-brand-950">Popular Grocery Products</h2>
            </div>
            <Link to="/shop" className="text-sm font-bold text-brand-800 hover:underline inline-flex items-center gap-1">
              Browse All <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {products.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 6. PRICE COMPARISON HIGHLIGHTS */}
      {comparisons.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="rounded-3xl bg-white border border-cream-200 p-6 sm:p-8 shadow-soft">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Live Market Tracker</p>
                <h2 className="mt-1 text-2xl font-extrabold text-brand-950">Price Comparison Highlights</h2>
              </div>
              <Link to="/compare" className="btn-secondary !py-2">
                Full Comparison Tool <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {comparisons.map((c) => (
                <Link
                  key={c.catalogKey}
                  to={`/compare?q=${encodeURIComponent(c.name)}`}
                  className="rounded-2xl border border-cream-200 bg-cream-50/70 p-4 hover:border-brand-300 transition"
                >
                  <p className="text-xs font-semibold text-slate-500">{c.category}</p>
                  <h4 className="mt-0.5 font-bold text-brand-950 truncate">{c.name}</h4>
                  <p className="mt-3 font-display text-xl font-extrabold text-brand-800">
                    {formatINR(c.lowestPricePerBaseUnit)}{' '}
                    <span className="text-xs font-medium text-slate-500">{c.baseUnitLabel}</span>
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    Lowest at <span className="font-semibold">{c.lowestShopName}</span> ({c.storeCount} store{c.storeCount > 1 ? 's' : ''})
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. AI RECOMMENDATIONS */}
      {aiRecs.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-limeaccent-600">
                <Sparkles className="h-3.5 w-3.5" /> AI-Assisted Picks
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-brand-950">Recommended For You</h2>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {aiRecs.map((rec) => (
              <div key={rec.product_id} className="space-y-1.5">
                <ProductCard product={rec.product} />
                <p className="text-[11px] font-medium text-brand-800 px-1 flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-limeaccent-600 shrink-0" /> {rec.reason}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 8. HOW STORECONNECT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Simple & Transparent</p>
          <h2 className="mt-1 text-3xl font-extrabold text-brand-950">How StoreConnect Works</h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { step: '01', title: 'Discover & Compare', desc: 'Browse verified local Kirana stores and compare normalized unit prices.', icon: ArrowRightLeft },
            { step: '02', title: 'Build Single-Store Cart', desc: 'Pick the best-value store for your groceries and check out effortlessly.', icon: Wallet },
            { step: '03', title: 'Weigh & Approve Bill', desc: 'Shopkeeper updates exact weight; you approve the revised bill before dispatch.', icon: Scale },
            { step: '04', title: 'Fresh Delivery', desc: 'Track live status updates over Socket.IO and pay safely via COD.', icon: Truck },
          ].map(({ step, title, desc, icon: Icon }) => (
            <div key={step} className="card p-6 relative">
              <span className="font-display text-4xl font-extrabold text-cream-200 absolute top-4 right-5">
                {step}
              </span>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-800 text-harvest-400">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-extrabold text-brand-950">{title}</h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 9. BENEFITS */}
      <section className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
        <div className="rounded-3xl bg-brand-900 p-8 sm:p-10 text-white grid md:grid-cols-3 gap-6">
          {[
            { title: 'Zero Unverified Accounts', desc: 'Enterprise-grade RBAC controlled exclusively by Super Admin with mandatory password resets.' },
            { title: 'No Surprise Bills', desc: 'Both requested and actual weighed quantities are preserved with transparent customer approval.' },
            { title: 'Resilient AI Integration', desc: 'Powered by a Python FastAPI ML engine with automatic deterministic fallback for 100% uptime.' },
          ].map((b) => (
            <div key={b.title} className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-limeaccent-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-white">{b.title}</h4>
                <p className="text-sm text-brand-100/75 mt-1">{b.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
