import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  ArrowRightLeft,
  Sparkles,
  ClipboardList,
  AlertTriangle,
  Store,
  ShoppingCart,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { StatCard, StatusBadge } from '../../components/UIPrimitives';
import { ProductCard } from '../../components/ProductCard';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { formatINR, formatDateTime } from '../../utils/format';

export const CUSTOMER_NAV = [
  { to: '/customer', label: 'Overview', icon: ShoppingBag, end: true },
  { to: '/customer/orders', label: 'My Orders & Bills', icon: ClipboardList },
  { to: '/shop', label: 'Browse Groceries', icon: Store },
  { to: '/compare', label: 'Price Compare', icon: ArrowRightLeft },
  { to: '/budget-ai', label: 'AI Budget Planner', icon: Sparkles },
  { to: '/cart', label: 'My Cart', icon: ShoppingCart },
];

export function CustomerDashboard() {
  const { user } = useAuth();
  const { itemCount } = useCart();
  const [orders, setOrders] = useState([]);
  const [recs, setRecs] = useState([]);

  useEffect(() => {
    api.get('/orders/my?limit=10').then(({ data }) => setOrders(data.orders || [])).catch(() => {});
    api.get('/ai/recommendations?limit=4').then(({ data }) => setRecs(data.recommendations || [])).catch(() => {});
  }, []);

  const pendingBillOrders = orders.filter((o) => o.orderStatus === 'BILL_APPROVAL');
  const activeOrders = orders.filter((o) =>
    ['PENDING', 'ACCEPTED', 'PREPARING', 'BILL_APPROVAL', 'CONFIRMED', 'OUT_FOR_DELIVERY'].includes(o.orderStatus)
  );
  const totalSpent = orders
    .filter((o) => !['CANCELLED', 'REJECTED'].includes(o.orderStatus))
    .reduce((sum, o) => sum + Number(o.finalTotal || 0), 0);

  return (
    <DashboardLayout
      title={`Welcome, ${user?.name?.split(' ')[0] || 'Shopper'}`}
      subtitle="Track orders, approve actual-weight bills & explore AI grocery picks"
      navItems={CUSTOMER_NAV}
    >
      <div className="space-y-6">
        {pendingBillOrders.length > 0 && (
          <div className="rounded-2xl border border-orange-300 bg-orange-50 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-orange-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-orange-950">
                  {pendingBillOrders.length} order{pendingBillOrders.length > 1 ? 's' : ''} awaiting your revised bill approval!
                </p>
                <p className="text-xs text-orange-800 mt-0.5">
                  Your shopkeeper updated actual weighed quantities. Approve or reject to proceed.
                </p>
              </div>
            </div>
            <Link to="/customer/orders" className="btn-primary !bg-orange-600 hover:!bg-orange-700 !text-xs">
              Review Bills →
            </Link>
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Active Orders" value={activeOrders.length} icon={ClipboardList} tone="sky" />
          <StatCard title="Pending Bill Approval" value={pendingBillOrders.length} icon={AlertTriangle} tone="amber" />
          <StatCard title="Cart Items" value={itemCount} icon={ShoppingCart} tone="brand" />
          <StatCard title="Total Spent" value={formatINR(totalSpent)} icon={ShoppingBag} tone="lime" />
        </div>

        {/* Recent Orders */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-cream-200">
            <h2 className="font-extrabold text-brand-950">Recent Orders</h2>
            <Link to="/customer/orders" className="text-xs font-bold text-brand-800 hover:underline">
              View All →
            </Link>
          </div>
          {orders.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-500">You haven&apos;t placed any orders yet.</p>
              <Link to="/shop" className="btn-primary mt-4 !text-xs">Browse Fresh Groceries</Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-cream-200 bg-cream-50">
                    <th className="px-5 py-3">Order #</th>
                    <th className="px-4 py-3">Store</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-100">
                  {orders.slice(0, 5).map((o) => (
                    <tr key={o._id} className="hover:bg-cream-50/50">
                      <td className="px-5 py-3 font-bold text-brand-950">{o.orderNumber}</td>
                      <td className="px-4 py-3 text-slate-700">{o.shopId?.shopName || 'Store'}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(o.createdAt)}</td>
                      <td className="px-4 py-3 font-bold text-brand-900">{formatINR(o.finalTotal)}</td>
                      <td className="px-5 py-3"><StatusBadge status={o.orderStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* AI Personalized Picks */}
        {recs.length > 0 && (
          <div>
            <h2 className="text-lg font-extrabold text-brand-950 mb-4 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-limeaccent-600" /> AI Picks For You
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recs.map((r) => (
                <div key={r.product_id} className="space-y-1">
                  <ProductCard product={r.product} />
                  <p className="text-[11px] font-medium text-brand-800 px-1">{r.reason}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
