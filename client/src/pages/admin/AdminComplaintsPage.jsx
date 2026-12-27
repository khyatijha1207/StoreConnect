import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { ADMIN_NAV } from './AdminDashboard';
import { api, getErrorMessage } from '../../services/api';
import { formatDateTime } from '../../utils/format';

export function AdminComplaintsPage() {
  const [items, setItems] = useState([]);

  const load = async () => {
    const { data } = await api.get('/admin/complaints');
    setItems(data.complaints || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const updateTicket = async (id, status) => {
    const adminNote = window.prompt('Admin resolution note (optional):') || '';
    try {
      await api.patch(`/admin/complaints/${id}`, { status, adminNote });
      toast.success(`Marked as ${status}`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <DashboardLayout title="Complaints & Password Reset Requests" subtitle="Review customer issues and forgotten-password requests" navItems={ADMIN_NAV}>
      <div className="space-y-4">
        {items.length === 0 ? (
          <div className="card p-10 text-center text-sm text-slate-400">No complaints or reset requests.</div>
        ) : (
          items.map((c) => (
            <div key={c._id} className="card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className={`badge ${c.type === 'PASSWORD_RESET_REQUEST' ? 'bg-amber-100 text-amber-800' : 'bg-red-50 text-red-700'}`}>
                    {c.type.replace(/_/g, ' ')}
                  </span>
                  <h4 className="mt-1.5 font-extrabold text-brand-950">{c.subject}</h4>
                  <p className="text-xs text-slate-500">
                    From: {c.userId?.email || c.requesterEmail} · {formatDateTime(c.createdAt)}
                  </p>
                </div>
                <span className={`badge ${c.status === 'RESOLVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'}`}>
                  {c.status}
                </span>
              </div>
              <p className="text-sm text-slate-700">{c.description}</p>
              {c.adminNote && <p className="text-xs text-brand-800 bg-brand-50 rounded-xl p-2.5">Admin note: {c.adminNote}</p>}
              {['OPEN', 'IN_REVIEW'].includes(c.status) && (
                <div className="flex gap-2 pt-2 border-t border-cream-200">
                  <button onClick={() => updateTicket(c._id, 'RESOLVED')} className="btn-primary !py-1.5 !px-3 !text-xs">Mark Resolved</button>
                  <button onClick={() => updateTicket(c._id, 'REJECTED')} className="btn-secondary !py-1.5 !px-3 !text-xs">Reject</button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </DashboardLayout>
  );
}
