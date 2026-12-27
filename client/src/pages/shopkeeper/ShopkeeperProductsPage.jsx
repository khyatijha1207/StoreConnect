import { useState, useEffect } from 'react';
import { Plus, Edit3, Trash2, Upload, X, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { SHOPKEEPER_NAV } from './ShopkeeperDashboard';
import { EmptyState } from '../../components/UIPrimitives';
import { api, getErrorMessage } from '../../services/api';
import { formatINR, formatUnitLabel, resolveImageUrl } from '../../utils/format';

const EMPTY_FORM = {
  name: '',
  categoryId: '',
  brand: 'Local Fresh',
  description: '',
  price: '',
  unit: 'kg',
  unitSize: 1,
  stock: 20,
  lowStockThreshold: 5,
  image: '',
  tags: '',
  isAvailable: true,
  isWeighable: true,
};

export function ShopkeeperProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    const [pRes, cRes] = await Promise.all([api.get('/products/mine'), api.get('/shops/categories')]);
    setProducts(pRes.data.products || []);
    setCategories(cRes.data.categories || []);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?._id || '' });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name,
      categoryId: p.categoryId?._id || p.categoryId,
      brand: p.brand || '',
      description: p.description || '',
      price: p.price,
      unit: p.unit,
      unitSize: p.unitSize,
      stock: p.stock,
      lowStockThreshold: p.lowStockThreshold,
      image: p.image || '',
      tags: (p.tags || []).join(', '),
      isAvailable: p.isAvailable,
      isWeighable: Boolean(p.isWeighable),
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    try {
      setUploading(true);
      const { data } = await api.post('/products/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((f) => ({ ...f, image: data.imageUrl }));
      toast.success('Product image uploaded');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...form,
        price: Number(form.price),
        unitSize: Number(form.unitSize),
        stock: Number(form.stock),
        lowStockThreshold: Number(form.lowStockThreshold),
      };
      if (editingId) {
        await api.put(`/products/mine/${editingId}`, payload);
        toast.success('Product updated');
      } else {
        await api.post('/products/mine', payload);
        toast.success('Product added to inventory');
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this product from your inventory?')) return;
    try {
      await api.delete(`/products/mine/${id}`);
      toast.success('Product deleted');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <DashboardLayout
      title="Products & Inventory"
      subtitle="Manage pricing, units, weighability, stock & product photos"
      navItems={SHOPKEEPER_NAV}
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <button onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" /> Add New Product
          </button>
        </div>

        {products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Your store catalog is empty"
            description="Start adding groceries with flexible units (kg, g, L, ml, pcs) so customers can compare prices and order."
            action={<button onClick={openCreate} className="btn-primary">Add First Product</button>}
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-cream-50 text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-cream-200">
                  <tr>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Price / Unit</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-100">
                  {products.map((p) => {
                    const low = p.stock <= p.lowStockThreshold;
                    return (
                      <tr key={p._id} className="hover:bg-cream-50/50">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={resolveImageUrl(p.image)}
                              alt={p.name}
                              className="h-11 w-11 rounded-xl object-cover bg-cream-200"
                              onError={(e) => {
                                e.currentTarget.src = '/images/cat-vegetables.jpg';
                              }}
                            />
                            <div>
                              <p className="font-bold text-brand-950">{p.name}</p>
                              <p className="text-xs text-slate-500">
                                {p.brand} {p.isWeighable ? '· Weighable' : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{p.categoryId?.name}</td>
                        <td className="px-4 py-3 font-bold text-brand-900">
                          {formatINR(p.price)} / {formatUnitLabel(p.unitSize, p.unit)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`badge ${p.stock === 0 ? 'bg-red-100 text-red-700' : low ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                            {p.stock} {p.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`badge ${p.isAvailable ? 'bg-brand-50 text-brand-800' : 'bg-slate-100 text-slate-600'}`}>
                            {p.isAvailable ? 'Listed' : 'Hidden'}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right space-x-1">
                          <button onClick={() => openEdit(p)} className="inline-flex p-2 rounded-lg text-slate-600 hover:bg-brand-50 hover:text-brand-800">
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button onClick={() => handleDelete(p._id)} className="inline-flex p-2 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm overflow-y-auto">
          <form onSubmit={handleSave} className="w-full max-w-xl card p-6 space-y-4 my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-brand-950">{editingId ? 'Edit Product' : 'Add Product'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600">Product Name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field mt-1" placeholder="Fresh Red Tomatoes" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Category</label>
                <select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="input-field mt-1">
                  {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Brand</label>
                <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="input-field mt-1" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Price (₹)</label>
                <input required type="number" step="0.01" min="0.5" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="input-field mt-1" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Unit</label>
                <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="input-field mt-1">
                  <option value="kg">Kilogram (kg)</option>
                  <option value="g">Gram (g)</option>
                  <option value="L">Litre (L)</option>
                  <option value="ml">Millilitre (ml)</option>
                  <option value="pcs">Piece (pcs)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Pack Size (price applies to)</label>
                <input required type="number" step="0.01" min="0.01" value={form.unitSize} onChange={(e) => setForm({ ...form, unitSize: e.target.value })} className="input-field mt-1" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Current Stock ({form.unit})</label>
                <input required type="number" step="0.01" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="input-field mt-1" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Low Stock Alert Threshold</label>
                <input required type="number" step="0.01" min="0" value={form.lowStockThreshold} onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })} className="input-field mt-1" />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600">Description</label>
              <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field mt-1" />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="btn-secondary !text-xs cursor-pointer">
                <Upload className="h-3.5 w-3.5" /> {uploading ? 'Uploading...' : 'Upload Photo'}
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
              <input
                value={form.image}
                onChange={(e) => setForm({ ...form, image: e.target.value })}
                placeholder="Or image URL /path"
                className="input-field flex-1"
              />
            </div>

            <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="Tags (comma-separated, e.g. fresh, organic, daily)" className="input-field" />

            <div className="flex items-center gap-6 text-xs font-semibold text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} />
                Available for customers
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.isWeighable} onChange={(e) => setForm({ ...form, isWeighable: e.target.checked })} />
                Weighable (supports actual-weight revised billing)
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Product'}</button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
