import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Store,
  Tags,
  ClipboardList,
  MessageSquareWarning,
  ShieldCheck,
  IndianRupee,
  Package,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { StatCard, StatusBadge } from '../../components/UIPrimitives';
import { api } from '../../services/api';
import { formatINR, formatDateTime } from '../../utils/format';

export const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users & Temp Passwords', icon: Users },
  { to: '/admin/shops', label: 'Shop Approvals', icon: Store },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
  { to: '/admin/orders', label: 'All Orders', icon: ClipboardList },
  { to: '/admin/complaints', label: 'Complaints & Resets', icon: MessageSquareWarning },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
];

export function AdminDashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/admin/stats').then((res) => setData(res.data)).catch(() => {});
  }, []);

  const stats = data?.stats || {};

  return (
    <DashboardLayout
      title="Super Admin Command Center"
      subtitle="Enterprise platform control, user provisioning, shop approvals & audit trails"
      navItems={ADMIN_NAV}
    >
      <div className="space-y-6">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Customers" value={stats.totalCustomers ?? '—'} subtitle={`${stats.activeUsers ?? 0} total active accounts`} icon={Users} tone="brand" />
          <StatCard title="Shops" value={stats.approvedShops ?? '—'} subtitle={`${stats.pendingShops ?? 0} pending approval`} icon={Store} tone="amber" />
          <StatCard title="Gross Order Volume" value={formatINR(stats.grossVolume)} subtitle={`${stats.totalOrders ?? 0} total orders`} icon={IndianRupee} tone="lime" />
          <StatCard title="Open Tickets" value={stats.openComplaints ?? '—'} subtitle={`${stats.totalProducts ?? 0} live products`} icon={Package} tone="sky" />
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-brand-950">7-Day Platform Order Volume</h3>
              <span className="text-xs font-semibold text-slate-500">Revenue (₹)</span>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.trend || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e6dcc8" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Bar dataKey="revenue" fill="#14532D" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4 card p-5">
            <h3 className="font-extrabold text-brand-950 mb-4">Orders by Status</h3>
            {(data?.ordersByStatus || []).length === 0 ? (
              <p className="text-xs text-slate-400">No orders placed yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.ordersByStatus.map((row) => (
                  <li key={row.status} className="flex items-center justify-between">
                    <StatusBadge status={row.status} />
                    <span className="font-display font-extrabold text-brand-950">{row.count}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 pt-4 border-t border-cream-200 grid grid-cols-2 gap-2">
              <Link to="/admin/users" className="btn-primary !text-xs !py-2">Create User</Link>
              <Link to="/admin/shops" className="btn-secondary !text-xs !py-2">Review Shops</Link>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-cream-200 flex justify-between items-center">
              <h3 className="font-extrabold text-brand-950">Recent Orders</h3>
              <Link to="/admin/orders" className="text-xs font-bold text-brand-800 hover:underline">All →</Link>
            </div>
            <div className="divide-y divide-cream-100">
              {(data?.recentOrders || []).length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-400">No orders yet.</p>
              ) : (
                data.recentOrders.map((o) => (
                  <div key={o._id} className="px-5 py-3 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-bold text-brand-950">{o.orderNumber}</p>
                      <p className="text-xs text-slate-500">
                        {o.customerId?.name} → {o.shopId?.shopName} · {formatINR(o.finalTotal)}
                      </p>
                    </div>
                    <StatusBadge status={o.orderStatus} />
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-cream-200 flex justify-between items-center">
              <h3 className="font-extrabold text-brand-950">Recent Security & Audit Events</h3>
              <Link to="/admin/audit-logs" className="text-xs font-bold text-brand-800 hover:underline">View Logs →</Link>
            </div>
            <div className="divide-y divide-cream-100">
              {(data?.recentLogs || []).map((log) => (
                <div key={log._id} className="px-5 py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-brand-900">{log.action}</span>
                    <span className="text-slate-400">{formatDateTime(log.createdAt)}</span>
                  </div>
                  <p className="text-slate-600 mt-0.5">{log.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
