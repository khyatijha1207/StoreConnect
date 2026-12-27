import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Scale, Store, ArrowRightLeft } from 'lucide-react';
import { formatINR, formatUnitLabel, resolveImageUrl } from '../utils/format';
import { useCart } from '../context/CartContext';
import { ConfirmDialog } from './UIPrimitives';

export function ProductCard({ product, onAdded }) {
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [conflictOpen, setConflictOpen] = useState(false);

  const inStock = Number(product.stock) > 0 && product.isAvailable;

  const handleAdd = async (replaceShop = false) => {
    setAdding(true);
    const defaultQty = product.unitSize ? Number(product.unitSize) : 1;
    const res = await addToCart(product._id, defaultQty, replaceShop);
    setAdding(false);
    if (res.requireLogin) {
      navigate('/login');
    } else if (res.differentShop) {
      setConflictOpen(true);
    } else if (res.ok && onAdded) {
      onAdded(product);
    }
  };

  return (
    <>
      <div className="group card flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-card">
        <Link to={`/products/${product._id}`} className="relative aspect-[4/3] overflow-hidden bg-cream-200/60">
          <img
            src={resolveImageUrl(product.image || product.categoryId?.image)}
            alt={product.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            onError={(e) => {
              e.currentTarget.src = '/images/cat-vegetables.jpg';
            }}
          />
          {product.isWeighable && (
            <span className="absolute top-2.5 left-2.5 badge bg-brand-900/90 text-harvest-300 backdrop-blur-sm">
              <Scale className="h-3 w-3" /> Weighable
            </span>
          )}
          {!inStock && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px]">
              <span className="badge bg-white text-red-700 font-bold">Out of Stock</span>
            </div>
          )}
        </Link>

        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500">
            <span className="truncate flex items-center gap-1">
              <Store className="h-3 w-3 text-brand-600" />
              {product.shopId?.shopName || 'Local Store'}
            </span>
            <span className="shrink-0 rounded bg-cream-100 px-1.5 py-0.5 text-brand-800">
              {formatUnitLabel(product.unitSize, product.unit)}
            </span>
          </div>

          <Link
            to={`/products/${product._id}`}
            className="mt-1.5 line-clamp-2 text-sm font-bold text-brand-950 hover:text-brand-700"
          >
            {product.name}
          </Link>
          <p className="text-xs text-slate-500 mt-0.5">{product.brand}</p>

          <div className="mt-auto pt-3 flex items-end justify-between gap-2">
            <div>
              <p className="font-display text-lg font-extrabold text-brand-900 leading-none">
                {formatINR(product.price)}
              </p>
              {product.normalizedPrice && (
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {formatINR(product.normalizedPrice.pricePerBaseUnit)} {product.normalizedPrice.label}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Link
                to={`/compare?q=${encodeURIComponent(product.name)}`}
                title="Compare across stores"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-cream-300 text-slate-600 transition hover:bg-cream-100 hover:text-brand-800"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" />
              </Link>
              <button
                disabled={!inStock || adding}
                onClick={() => handleAdd(false)}
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-brand-800 px-3.5 text-xs font-bold text-white transition hover:bg-brand-900 disabled:bg-slate-200 disabled:text-slate-400"
              >
                <Plus className="h-3.5 w-3.5" /> {adding ? '...' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={conflictOpen}
        title="Replace Cart Items?"
        message="StoreConnect orders are fulfilled by a single store per checkout. Would you like to clear your current cart and add this item instead?"
        confirmLabel="Replace Cart"
        onCancel={() => setConflictOpen(false)}
        onConfirm={() => {
          setConflictOpen(false);
          handleAdd(true);
        }}
      />
    </>
  );
}
