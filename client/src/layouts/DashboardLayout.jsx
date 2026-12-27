import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, ExternalLink } from 'lucide-react';
import { Logo } from '../components/Logo';
import { NotificationBell } from '../components/UIPrimitives';
import { useAuth } from '../context/AuthContext';

export function DashboardLayout({ title, subtitle, navItems = [], children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderSidebar = () => (
    <div className="flex h-full flex-col bg-brand-950 text-white">
      <div className="flex items-center justify-between px-5 py-5 border-b border-brand-900">
        <Link to="/">
          <Logo light />
        </Link>
        <button onClick={() => setSidebarOpen(false)} className="lg:hidden rounded-lg p-1 text-brand-200 hover:bg-brand-900">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 py-4">
        <div className="rounded-xl bg-brand-900/70 p-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-limeaccent-400">
            {user?.role?.replace('_', ' ')}
          </p>
          <p className="mt-0.5 text-sm font-bold truncate">{user?.name}</p>
          <p className="text-xs text-brand-100/60 truncate">{user?.email}</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 space-y-1">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                isActive
                  ? 'bg-harvest-400 text-brand-950 shadow-sm'
                  : 'text-brand-100/80 hover:bg-brand-900 hover:text-white'
              }`
            }
          >
            {Icon && <Icon className="h-4 w-4 shrink-0" />}
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-brand-900 space-y-1">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-brand-100/75 hover:bg-brand-900 hover:text-white"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Public Marketplace
        </Link>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-950/50 hover:text-red-200 transition"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-cream-100">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{renderSidebar()}</aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{renderSidebar()}</aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-cream-200 bg-white/95 px-4 py-3.5 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl border border-cream-300 text-brand-950"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-brand-950 truncate">{title}</h1>
              {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <NotificationBell />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
