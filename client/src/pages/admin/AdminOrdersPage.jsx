import { useState, useEffect } from 'react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { ADMIN_NAV } from './AdminDashboard';
import { StatusBadge } from '../../components/UIPrimitives';
import { api } from '../../services/api';
import { formatINR, formatDateTime } from '../../utils/format';

export function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState('');

  useEffect(() => {
    api.get(`/admin/orders${status ? `?status=${status}` : ''}`).then(({ data }) => setOrders(data.orders || [])).catch(() => {});
  }, [status]);

  return (
    <DashboardLayout title="Platform Order Monitor" subtitle="Track all orders across every local store" navItems={ADMIN_NAV}>
      <div className="space-y-4">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field w-56">
          <option value="">All Statuses</option>
          {['PENDING', 'ACCEPTED', 'PREPARING', 'BILL_APPROVAL', 'CONFIRMED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'REJECTED', 'CANCELLED'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cream-50 text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-cream-200">
                <tr>
                  <th className="px-5 py-3">Order #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Shop</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3">Placed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {orders.map((o) => (
                  <tr key={o._id}>
                    <td className="px-5 py-3 font-bold text-brand-950">{o.orderNumber}</td>
                    <td className="px-4 py-3 text-slate-700">{o.customerId?.name || '—'}</td>
                    <td className="px-4 py-3 text-slate-700">{o.shopId?.shopName || '—'}</td>
                    <td className="px-4 py-3 font-bold text-brand-900">{formatINR(o.finalTotal)}</td>
                    <td className="px-4 py-3"><StatusBadge status={o.orderStatus} /></td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatDateTime(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
