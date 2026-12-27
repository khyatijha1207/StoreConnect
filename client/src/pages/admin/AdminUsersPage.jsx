import { useState, useEffect, useCallback } from 'react';
import { UserPlus, KeyRound, Copy, Check, ShieldAlert, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { ADMIN_NAV } from './AdminDashboard';
import { api, getErrorMessage } from '../../services/api';
import { formatDateTime } from '../../utils/format';

export function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [tempPwdModal, setTempPwdModal] = useState(null);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'CUSTOMER',
    shopName: '',
    shopAddress: '',
    shopArea: '',
    shopCity: 'Bengaluru',
  });
  const [creating, setCreating] = useState(false);

  const loadUsers = useCallback(async () => {
    const qs = new URLSearchParams();
    if (roleFilter) qs.set('role', roleFilter);
    if (search.trim()) qs.set('search', search.trim());
    const { data } = await api.get(`/admin/users?${qs.toString()}`);
    setUsers(data.users || []);
  }, [roleFilter, search]);

  useEffect(() => {
    loadUsers().catch(() => {});
  }, [loadUsers]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setCreating(true);
      const payload = { ...form };
      if (payload.role !== 'SHOPKEEPER') {
        delete payload.shopName;
        delete payload.shopAddress;
        delete payload.shopArea;
        delete payload.shopCity;
      } else if (!payload.shopName.trim()) {
        delete payload.shopName;
      }
      const { data } = await api.post('/admin/users', payload);
      setCreateOpen(false);
      setForm({ name: '', email: '', phone: '', role: 'CUSTOMER', shopName: '', shopAddress: '', shopArea: '', shopCity: 'Bengaluru' });
      setCopied(false);
      setTempPwdModal({
        title: `${data.user.role} Account Created`,
        email: data.user.email,
        name: data.user.name,
        temporaryPassword: data.temporaryPassword,
      });
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (u) => {
    try {
      await api.patch(`/admin/users/${u._id}/status`, { isActive: !u.isActive });
      toast.success(`Account ${!u.isActive ? 'activated' : 'deactivated'}`);
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const resetPassword = async (u) => {
    if (!window.confirm(`Generate a new one-time temporary password for ${u.email}?`)) return;
    try {
      const { data } = await api.post(`/admin/users/${u._id}/reset-password`);
      setCopied(false);
      setTempPwdModal({
        title: 'Temporary Password Reset',
        email: data.user.email,
        name: data.user.name,
        temporaryPassword: data.temporaryPassword,
      });
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const copyPassword = async (text) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Temporary password copied to clipboard');
  };

  return (
    <DashboardLayout
      title="User Management"
      subtitle="Provision Customer & Shopkeeper accounts with one-time temporary passwords"
      navItems={ADMIN_NAV}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                className="input-field pl-9 w-64"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="input-field w-44"
            >
              <option value="">All Roles</option>
              <option value="CUSTOMER">Customers</option>
              <option value="SHOPKEEPER">Shopkeepers</option>
              <option value="SUPER_ADMIN">Super Admins</option>
            </select>
          </div>
          <button onClick={() => setCreateOpen(true)} className="btn-primary">
            <UserPlus className="h-4 w-4" /> Create Account
          </button>
        </div>

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cream-50 text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-cream-200">
                <tr>
                  <th className="px-5 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Password State</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-cream-50/50">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-brand-950">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`badge ${
                        u.role === 'SUPER_ADMIN' ? 'bg-purple-100 text-purple-800' :
                        u.role === 'SHOPKEEPER' ? 'bg-harvest-100 text-brand-900' :
                        'bg-brand-50 text-brand-800'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {u.mustChangePassword ? (
                        <span className="badge bg-amber-100 text-amber-800">Temp (Must Change)</span>
                      ) : (
                        <span className="text-emerald-700 font-semibold">Updated</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`badge ${u.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">{formatDateTime(u.lastLoginAt)}</td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <button onClick={() => resetPassword(u)} className="btn-secondary !py-1 !px-2.5 !text-xs">
                        <KeyRound className="h-3.5 w-3.5" /> Reset Pwd
                      </button>
                      {u.role !== 'SUPER_ADMIN' && (
                        <button
                          onClick={() => toggleActive(u)}
                          className={`rounded-xl px-2.5 py-1 text-xs font-bold border ${
                            u.isActive
                              ? 'border-red-200 text-red-700 hover:bg-red-50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreate} className="w-full max-w-lg card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-brand-950">Create Managed Account</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-600">Account Role</label>
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="input-field mt-1">
                  <option value="CUSTOMER">Customer</option>
                  <option value="SHOPKEEPER">Shopkeeper</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Full Name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field mt-1" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Phone</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field mt-1" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-600">Email Address</label>
                <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field mt-1" />
              </div>
              {form.role === 'SHOPKEEPER' && (
                <>
                  <div className="sm:col-span-2 pt-2 border-t border-cream-200">
                    <p className="text-xs font-bold uppercase text-brand-700">Initial Shop Details (Optional)</p>
                  </div>
                  <div className="sm:col-span-2">
                    <input value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} placeholder="Shop Name (e.g. Green Basket Kirana)" className="input-field" />
                  </div>
                  <input value={form.shopArea} onChange={(e) => setForm({ ...form, shopArea: e.target.value })} placeholder="Area (e.g. Indiranagar)" className="input-field" />
                  <input value={form.shopCity} onChange={(e) => setForm({ ...form, shopCity: e.target.value })} placeholder="City" className="input-field" />
                </>
              )}
            </div>
            <p className="text-xs text-slate-500">
              A cryptographically random temporary password will be generated and displayed <strong>only once</strong>. The user must change it upon first login.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={creating} className="btn-primary">{creating ? 'Creating...' : 'Create & Generate Password'}</button>
            </div>
          </form>
        </div>
      )}

      {/* One-Time Temporary Password Display Modal */}
      {tempPwdModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md card p-6 space-y-4 border-2 border-amber-400">
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-6 w-6 text-amber-600 shrink-0" />
              <div>
                <h3 className="text-lg font-extrabold text-brand-950">{tempPwdModal.title}</h3>
                <p className="text-xs text-slate-500">For {tempPwdModal.name} ({tempPwdModal.email})</p>
              </div>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 font-semibold">
              Copy and share this temporary password securely right now. It is bcrypt-hashed in MongoDB and will NEVER be shown again.
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl bg-brand-950 px-4 py-3 text-white font-mono text-base tracking-wider">
              <span className="break-all">{tempPwdModal.temporaryPassword}</span>
              <button onClick={() => copyPassword(tempPwdModal.temporaryPassword)} className="shrink-0 rounded-lg bg-white/15 p-2 hover:bg-white/25">
                {copied ? <Check className="h-4 w-4 text-limeaccent-400" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
            <button onClick={() => setTempPwdModal(null)} className="btn-primary w-full">
              I have copied this password
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
