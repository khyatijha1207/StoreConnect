import { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { ADMIN_NAV } from './AdminDashboard';
import { api, getErrorMessage } from '../../services/api';
import { resolveImageUrl } from '../../utils/format';

const PRESET_IMAGES = [
  '/images/cat-vegetables.jpg',
  '/images/cat-fruits.jpg',
  '/images/cat-dairy.jpg',
  '/images/cat-grains.jpg',
  '/images/cat-spices.jpg',
  '/images/cat-snacks.jpg',
];

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(PRESET_IMAGES[0]);

  const load = async () => {
    const { data } = await api.get('/shops/categories');
    setCategories(data.categories || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/categories', { name, description, image, isActive: true });
      toast.success('Category created');
      setName('');
      setDescription('');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this category?')) return;
    try {
      await api.delete(`/admin/categories/${id}`);
      toast.success('Category deleted');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <DashboardLayout title="Category Management" subtitle="Manage grocery aisles shown across StoreConnect" navItems={ADMIN_NAV}>
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleCreate} className="lg:col-span-4 card p-5 space-y-4">
          <h3 className="font-extrabold text-brand-950">Add Category</h3>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Category name" className="input-field" />
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description" className="input-field" />
          <div>
            <p className="text-xs font-bold text-slate-600 mb-2">Choose Studio Image</p>
            <div className="grid grid-cols-3 gap-2">
              {PRESET_IMAGES.map((img) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => setImage(img)}
                  className={`rounded-xl overflow-hidden border-2 ${image === img ? 'border-brand-800' : 'border-transparent'}`}
                >
                  <img src={img} alt="" className="h-14 w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
          <button type="submit" className="btn-primary w-full">
            <Plus className="h-4 w-4" /> Add Category
          </button>
        </form>

        <div className="lg:col-span-8 grid sm:grid-cols-2 gap-4">
          {categories.map((cat) => (
            <div key={cat._id} className="card p-4 flex items-center gap-4">
              <img src={resolveImageUrl(cat.image)} alt={cat.name} className="h-16 w-16 rounded-xl object-cover bg-cream-200 shrink-0" />
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-brand-950 truncate">{cat.name}</h4>
                <p className="text-xs text-slate-500 line-clamp-2">{cat.description}</p>
              </div>
              <button onClick={() => handleDelete(cat._id)} className="p-2 text-slate-400 hover:text-red-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
