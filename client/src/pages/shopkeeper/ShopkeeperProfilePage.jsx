import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { SHOPKEEPER_NAV } from './ShopkeeperDashboard';
import { api, getErrorMessage } from '../../services/api';

export function ShopkeeperProfilePage() {
  const [form, setForm] = useState({
    shopName: '',
    description: '',
    address: { line1: '', area: '', city: 'Bengaluru', state: 'Karnataka', pincode: '' },
    lat: 12.9716,
    lng: 77.6412,
    contactDetails: { phone: '', email: '', whatsapp: '' },
    openingHours: '7:00 AM – 10:00 PM',
    deliveryRadiusKm: 5,
    deliveryFee: 20,
    minOrderAmount: 100,
    avgDeliveryMins: 25,
    isOpen: true,
  });
  const [approvalStatus, setApprovalStatus] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/shops/me').then(({ data }) => {
      if (data.shop) {
        const s = data.shop;
        setApprovalStatus(s.approvalStatus);
        setForm({
          shopName: s.shopName || '',
          description: s.description || '',
          address: s.address || { line1: '', area: '', city: 'Bengaluru', state: 'Karnataka', pincode: '' },
          lat: s.location?.coordinates?.[1] ?? 12.9716,
          lng: s.location?.coordinates?.[0] ?? 77.6412,
          contactDetails: s.contactDetails || { phone: '', email: '', whatsapp: '' },
          openingHours: s.openingHours || '7:00 AM – 10:00 PM',
          deliveryRadiusKm: s.deliveryRadiusKm ?? 5,
          deliveryFee: s.deliveryFee ?? 20,
          minOrderAmount: s.minOrderAmount ?? 100,
          avgDeliveryMins: s.avgDeliveryMins ?? 25,
          isOpen: s.isOpen ?? true,
        });
      }
    }).catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const { data } = await api.put('/shops/me', form);
      setApprovalStatus(data.shop.approvalStatus);
      toast.success('Shop profile saved!');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Shop Profile & Settings"
      subtitle={approvalStatus ? `Status: ${approvalStatus}` : 'Submit your store details for approval'}
      navItems={SHOPKEEPER_NAV}
    >
      <form onSubmit={handleSave} className="card p-6 sm:p-8 max-w-3xl space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-slate-600">Shop Name</label>
            <input required value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} className="input-field mt-1" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-slate-600">Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field mt-1" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-slate-600">Street Address</label>
            <input required value={form.address.line1} onChange={(e) => setForm({ ...form, address: { ...form.address, line1: e.target.value } })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Area / Locality</label>
            <input value={form.address.area} onChange={(e) => setForm({ ...form, address: { ...form.address, area: e.target.value } })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">City</label>
            <input value={form.address.city} onChange={(e) => setForm({ ...form, address: { ...form.address, city: e.target.value } })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Pincode</label>
            <input value={form.address.pincode} onChange={(e) => setForm({ ...form, address: { ...form.address, pincode: e.target.value } })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Phone</label>
            <input value={form.contactDetails.phone} onChange={(e) => setForm({ ...form, contactDetails: { ...form.contactDetails, phone: e.target.value } })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Latitude (Map Pin)</label>
            <input type="number" step="0.0001" value={form.lat} onChange={(e) => setForm({ ...form, lat: Number(e.target.value) })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Longitude (Map Pin)</label>
            <input type="number" step="0.0001" value={form.lng} onChange={(e) => setForm({ ...form, lng: Number(e.target.value) })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Delivery Fee (₹)</label>
            <input type="number" min="0" value={form.deliveryFee} onChange={(e) => setForm({ ...form, deliveryFee: Number(e.target.value) })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Opening Hours</label>
            <input value={form.openingHours} onChange={(e) => setForm({ ...form, openingHours: e.target.value })} className="input-field mt-1" />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-sm font-semibold text-brand-950 cursor-pointer">
          <input type="checkbox" checked={form.isOpen} onChange={(e) => setForm({ ...form, isOpen: e.target.checked })} />
          Store is currently OPEN and accepting orders
        </label>

        <div>
          <button type="submit" disabled={saving} className="btn-primary !px-8">
            {saving ? 'Saving...' : 'Save Shop Profile'}
          </button>
        </div>
      </form>
    </DashboardLayout>
  );
}
