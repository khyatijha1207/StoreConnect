import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ClipboardList,
  Store,
  AlertTriangle,
  IndianRupee,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { StatCard, StatusBadge } from '../../components/UIPrimitives';
import { api } from '../../services/api';
import { formatINR } from '../../utils/format';

export const SHOPKEEPER_NAV = [
  { to: '/shopkeeper', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/shopkeeper/products', label: 'Products & Inventory', icon: Package },
  { to: '/shopkeeper/orders', label: 'Orders & Billing', icon: ClipboardList },
  { to: '/shopkeeper/profile', label: 'Shop Profile', icon: Store },
];

export function ShopkeeperDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/shops/me/dashboard')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Shopkeeper Console" navItems={SHOPKEEPER_NAV}>
        <p className="py-12 text-center text-slate-500 text-sm">Loading shop dashboard...</p>
      </DashboardLayout>
    );
  }

  if (!data?.hasShop) {
    return (
      <DashboardLayout title="Shopkeeper Console" navItems={SHOPKEEPER_NAV}>
        <div className="card p-8 text-center max-w-xl mx-auto">
          <Store className="h-12 w-12 text-brand-700 mx-auto" />
          <h2 className="mt-3 text-xl font-extrabold text-brand-950">Set up your Kirana Store Profile</h2>
          <p className="mt-2 text-sm text-slate-500">
            Complete your store details and submit them for Super Admin approval so customers can start ordering.
          </p>
          <Link to="/shopkeeper/profile" className="btn-primary mt-5">
            Create Shop Profile
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const { shop, stats, lowStockProducts = [], bestSellers = [], salesTrend = [], demandForecast, recentOrders = [] } = data;

  return (
    <DashboardLayout
      title={shop.shopName}
      subtitle={`Approval status: ${shop.approvalStatus} · ${shop.isOpen ? 'Open for orders' : 'Currently closed'}`}
      navItems={SHOPKEEPER_NAV}
    >
      <div className="space-y-6">
        {shop.approvalStatus !== 'APPROVED' && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>Shop status: {shop.approvalStatus}.</strong> Customers can discover and order from your store once the Super Admin approves it.
            {shop.rejectionReason && ` Reason: ${shop.rejectionReason}`}
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Revenue" value={formatINR(stats.totalRevenue)} icon={IndianRupee} tone="lime" />
          <StatCard title="Pending Orders" value={stats.pendingOrders} subtitle={`${stats.billApprovalPending} awaiting bill approval`} icon={ClipboardList} tone="amber" />
          <StatCard title="Total Products" value={stats.totalProducts} icon={Package} tone="brand" />
          <StatCard title="Low Stock Alerts" value={stats.lowStockCount} subtitle={`${stats.outOfStockCount} out of stock`} icon={AlertTriangle} tone={stats.lowStockCount > 0 ? 'red' : 'sky'} />
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-brand-950">7-Day Sales Revenue</h3>
              <span className="text-xs font-semibold text-slate-500">Live from MongoDB orders</span>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e6dcc8" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Area type="monotone" dataKey="revenue" stroke="#14532D" fill="#BBF7D0" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-5">
            <div className="card p-5">
              <h3 className="font-extrabold text-brand-950 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-brand-700" /> AI Demand Forecast
              </h3>
              {demandForecast?.status === 'ok' ? (
                <div className="mt-3 space-y-1 text-sm">
                  <p className="text-slate-600">Projected next {demandForecast.horizon_days} days:</p>
                  <p className="font-display text-2xl font-extrabold text-brand-900">
                    {demandForecast.projected_total} orders
                  </p>
                  <p className="text-[11px] text-slate-400">{demandForecast.note || demandForecast.algorithm}</p>
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  {demandForecast?.message || 'More historical sales are needed before generating a demand forecast.'}
                </p>
              )}
            </div>

            <div className="card p-5">
              <h3 className="font-extrabold text-brand-950 mb-3">Best-Selling Products</h3>
              {bestSellers.length === 0 ? (
                <p className="text-xs text-slate-400">No sales recorded yet.</p>
              ) : (
                <ul className="space-y-2.5 text-sm">
                  {bestSellers.slice(0, 5).map((b) => (
                    <li key={b.productId} className="flex justify-between gap-2">
                      <span className="font-semibold text-brand-950 truncate">{b.name}</span>
                      <span className="font-bold text-brand-800 shrink-0">{formatINR(b.revenue)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Low Stock */}
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-cream-200 flex items-center justify-between">
              <h3 className="font-extrabold text-brand-950">Low Stock Alerts</h3>
              <Link to="/shopkeeper/products" className="text-xs font-bold text-brand-800 hover:underline">Manage →</Link>
            </div>
            {lowStockProducts.length === 0 ? (
              <p className="p-6 text-sm text-slate-400 text-center">All inventory levels are healthy.</p>
            ) : (
              <div className="divide-y divide-cream-100">
                {lowStockProducts.map((p) => (
                  <div key={p._id} className="px-5 py-3 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-semibold text-brand-950">{p.name}</p>
                      <p className="text-xs text-slate-500">Threshold: {p.lowStockThreshold} {p.unit}</p>
                    </div>
                    <span className={`badge ${p.stock === 0 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>
                      {p.stock} {p.unit} left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Orders */}
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-cream-200 flex items-center justify-between">
              <h3 className="font-extrabold text-brand-950">Recent Orders</h3>
              <Link to="/shopkeeper/orders" className="text-xs font-bold text-brand-800 hover:underline">View All →</Link>
            </div>
            {recentOrders.length === 0 ? (
              <p className="p-6 text-sm text-slate-400 text-center">No incoming orders yet.</p>
            ) : (
              <div className="divide-y divide-cream-100">
                {recentOrders.slice(0, 5).map((o) => (
                  <div key={o._id} className="px-5 py-3 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-bold text-brand-950">{o.orderNumber}</p>
                      <p className="text-xs text-slate-500">{o.customerId?.name || 'Customer'} · {formatINR(o.finalTotal)}</p>
                    </div>
                    <StatusBadge status={o.orderStatus} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
