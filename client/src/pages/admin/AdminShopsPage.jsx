import { useState, useEffect, useCallback } from 'react';
import { Check, X, Store } from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { ADMIN_NAV } from './AdminDashboard';
import { EmptyState } from '../../components/UIPrimitives';
import { api, getErrorMessage } from '../../services/api';

export function AdminShopsPage() {
  const [shops, setShops] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');

  const loadShops = useCallback(async () => {
    const { data } = await api.get(`/admin/shops${statusFilter ? `?status=${statusFilter}` : ''}`);
    setShops(data.shops || []);
  }, [statusFilter]);

  useEffect(() => {
    loadShops().catch(() => {});
  }, [loadShops]);

  const updateApproval = async (id, approvalStatus) => {
    let rejectionReason = '';
    if (approvalStatus === 'REJECTED') {
      rejectionReason = window.prompt('Optional rejection reason:') || '';
    }
    try {
      await api.patch(`/admin/shops/${id}/approval`, { approvalStatus, rejectionReason });
      toast.success(`Shop marked as ${approvalStatus}`);
      loadShops();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <DashboardLayout
      title="Shop Approval Management"
      subtitle="Verify neighborhood Kirana stores before they appear on the live marketplace"
      navItems={ADMIN_NAV}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {['', 'PENDING', 'APPROVED', 'REJECTED'].map((st) => (
            <button
              key={st || 'ALL'}
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                statusFilter === st ? 'bg-brand-800 text-white' : 'bg-white border border-cream-300 text-slate-700'
              }`}
            >
              {st || 'All Shops'}
            </button>
          ))}
        </div>

        {shops.length === 0 ? (
          <EmptyState icon={Store} title="No shops found" description="Shops submitted by shopkeepers appear here for review." />
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {shops.map((s) => (
              <div key={s._id} className="card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-brand-950">{s.shopName}</h3>
                    <p className="text-xs text-slate-500">
                      Owner: {s.ownerId?.name} ({s.ownerId?.email})
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      {s.address?.line1}, {s.address?.area}, {s.address?.city}
                    </p>
                  </div>
                  <span className={`badge ${
                    s.approvalStatus === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' :
                    s.approvalStatus === 'REJECTED' ? 'bg-red-100 text-red-700' :
                    'bg-amber-100 text-amber-800'
                  }`}>
                    {s.approvalStatus}
                  </span>
                </div>
                {s.rejectionReason && (
                  <p className="text-xs text-red-600 bg-red-50 rounded-xl p-2.5">Reason: {s.rejectionReason}</p>
                )}
                <div className="flex flex-wrap gap-2 pt-1 border-t border-cream-200">
                  {s.approvalStatus !== 'APPROVED' && (
                    <button onClick={() => updateApproval(s._id, 'APPROVED')} className="btn-primary !py-1.5 !px-3.5 !text-xs">
                      <Check className="h-3.5 w-3.5" /> Approve Shop
                    </button>
                  )}
                  {s.approvalStatus !== 'REJECTED' && (
                    <button onClick={() => updateApproval(s._id, 'REJECTED')} className="btn-danger !py-1.5 !px-3.5 !text-xs">
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
