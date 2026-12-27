import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Search,
  ShoppingCart,
  User,
  LogOut,
  Menu,
  X,
  ArrowRightLeft,
  Sparkles,
  Store,
  LayoutDashboard,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { NotificationBell } from '../components/UIPrimitives';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { getHomePathForRole } from '../routes/ProtectedRoute';

const LOCATIONS = [
  'Indiranagar, Bengaluru',
  'Koramangala, Bengaluru',
  'Jayanagar, Bengaluru',
  'HSR Layout, Bengaluru',
  'Whitefield, Bengaluru',
];

export function PublicLayout({ children }) {
  const { user, logout, selectedLocation, updateLocation } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(`/shop${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-cream-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4 shrink-0">
            <Link to="/">
              <Logo />
            </Link>
            <div className="hidden lg:flex items-center gap-1.5 rounded-xl border border-cream-200 bg-cream-50 px-3 py-1.5">
              <MapPin className="h-3.5 w-3.5 text-brand-700" />
              <select
                value={selectedLocation}
                onChange={(e) => updateLocation(e.target.value)}
                className="bg-transparent text-xs font-semibold text-brand-950 focus:outline-none cursor-pointer"
                aria-label="Select location"
              >
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tomatoes, rice, milk, local stores..."
              className="w-full rounded-xl border border-cream-300 bg-cream-50/70 pl-10 pr-4 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-700/15"
            />
          </form>

          {/* Desktop links */}
          <nav className="hidden xl:flex items-center gap-1 text-sm font-semibold text-slate-700">
            <NavLink
              to="/shop"
              className={({ isActive }) =>
                `px-3 py-2 rounded-xl transition ${isActive ? 'bg-brand-50 text-brand-800' : 'hover:bg-cream-100'}`
              }
            >
              Browse
            </NavLink>
            <NavLink
              to="/stores"
              className={({ isActive }) =>
                `px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5 ${
                  isActive ? 'bg-brand-50 text-brand-800' : 'hover:bg-cream-100'
                }`
              }
            >
              <Store className="h-3.5 w-3.5" /> Stores
            </NavLink>
            <NavLink
              to="/compare"
              className={({ isActive }) =>
                `px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5 ${
                  isActive ? 'bg-brand-50 text-brand-800' : 'hover:bg-cream-100'
                }`
              }
            >
              <ArrowRightLeft className="h-3.5 w-3.5" /> Compare
            </NavLink>
            <NavLink
              to="/budget-ai"
              className={({ isActive }) =>
                `px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5 ${
                  isActive ? 'bg-harvest-100 text-brand-900' : 'hover:bg-harvest-100/70 text-brand-800'
                }`
              }
            >
              <Sparkles className="h-3.5 w-3.5 text-limeaccent-600" /> AI Planner
            </NavLink>
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            {user?.role === 'CUSTOMER' && (
              <Link
                to="/cart"
                className="relative flex h-10 items-center gap-2 rounded-xl bg-brand-800 px-3.5 text-xs font-bold text-white transition hover:bg-brand-900"
              >
                <ShoppingCart className="h-4 w-4" />
                <span className="hidden sm:inline">Cart</span>
                {itemCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-harvest-400 px-1 text-[11px] font-extrabold text-brand-950">
                    {itemCount}
                  </span>
                )}
              </Link>
            )}

            {user ? (
              <>
                <NotificationBell />
                <Link
                  to={getHomePathForRole(user.role)}
                  className="hidden sm:inline-flex h-10 items-center gap-2 rounded-xl border border-cream-300 bg-white px-3.5 text-xs font-bold text-brand-950 hover:bg-brand-50"
                >
                  <LayoutDashboard className="h-4 w-4 text-brand-700" />
                  Dashboard
                </Link>
                <button
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                  title="Logout"
                  className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl border border-cream-300 text-slate-600 hover:bg-red-50 hover:text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <Link to="/login" className="btn-primary !py-2 !px-4 !text-xs sm:!text-sm">
                <User className="h-4 w-4" /> Sign In
              </Link>
            )}

            <button
              onClick={() => setMobileOpen((o) => !o)}
              className="xl:hidden flex h-10 w-10 items-center justify-center rounded-xl border border-cream-300 text-brand-950"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="xl:hidden border-t border-cream-200 bg-white px-4 py-4 space-y-3">
            <form onSubmit={handleSearch} className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search groceries..."
                className="input-field pl-10"
              />
            </form>
            <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
              <Link onClick={() => setMobileOpen(false)} to="/shop" className="rounded-xl bg-cream-50 px-3 py-2.5 text-brand-950">Browse Groceries</Link>
              <Link onClick={() => setMobileOpen(false)} to="/stores" className="rounded-xl bg-cream-50 px-3 py-2.5 text-brand-950">Nearby Stores</Link>
              <Link onClick={() => setMobileOpen(false)} to="/compare" className="rounded-xl bg-cream-50 px-3 py-2.5 text-brand-950">Compare Prices</Link>
              <Link onClick={() => setMobileOpen(false)} to="/budget-ai" className="rounded-xl bg-harvest-100 px-3 py-2.5 text-brand-950">AI Budget Planner</Link>
            </div>
            {user && (
              <div className="flex items-center justify-between pt-2 border-t border-cream-200">
                <Link onClick={() => setMobileOpen(false)} to={getHomePathForRole(user.role)} className="text-sm font-bold text-brand-800">
                  Go to Dashboard →
                </Link>
                <button
                  onClick={async () => {
                    await logout();
                    navigate('/');
                    setMobileOpen(false);
                  }}
                  className="text-sm font-semibold text-red-600"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-brand-950 text-brand-100 mt-16">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <Logo light />
            <p className="mt-4 max-w-md text-sm text-brand-100/75 leading-relaxed">
              Your Local Stores, Just One Click Away. StoreConnect empowers trusted neighborhood Kirana stores with smart price comparison, flexible actual-weight billing, inventory tracking, and AI-assisted shopping.
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-900 px-3 py-1 text-xs font-medium text-limeaccent-400">
              Enterprise Controlled-Access Marketplace
            </p>
          </div>
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-3">Marketplace</h4>
            <ul className="space-y-2 text-sm text-brand-100/75">
              <li><Link to="/shop" className="hover:text-harvest-400">Browse Products</Link></li>
              <li><Link to="/stores" className="hover:text-harvest-400">Approved Local Stores</Link></li>
              <li><Link to="/compare" className="hover:text-harvest-400">Smart Price Comparison</Link></li>
              <li><Link to="/budget-ai" className="hover:text-harvest-400">AI Budget Planner</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-3">Account & Help</h4>
            <ul className="space-y-2 text-sm text-brand-100/75">
              <li><Link to="/login" className="hover:text-harvest-400">Portal Sign In</Link></li>
              <li><Link to="/customer/orders" className="hover:text-harvest-400">Track Orders</Link></li>
              <li className="text-xs text-brand-100/50 pt-2">
                Accounts are provisioned exclusively by StoreConnect Super Admin.
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-brand-900 py-4 text-center text-xs text-brand-100/50">
          © {new Date().getFullYear()} StoreConnect · AI-Assisted Hyperlocal Grocery Marketplace
        </div>
      </footer>
    </div>
  );
}
