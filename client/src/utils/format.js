export function formatINR(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatUnitLabel(unitSize, unit) {
  if (!unitSize || Number(unitSize) === 1) return `1 ${unit}`;
  return `${unitSize} ${unit}`;
}

export function resolveImageUrl(path) {
  if (!path) return '/images/cat-vegetables.jpg';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('/images/')) {
    return path;
  }
  if (path.startsWith('/uploads/')) {
    const apiBase = import.meta.env.VITE_API_URL || '';
    if (apiBase.startsWith('http')) {
      return `${apiBase.replace(/\/api\/?$/, '')}${path}`;
    }
    return path;
  }
  return path;
}

export const ORDER_STATUS_META = {
  PENDING: { label: 'Pending', color: 'bg-amber-100 text-amber-800 border border-amber-200' },
  ACCEPTED: { label: 'Accepted', color: 'bg-sky-100 text-sky-800 border border-sky-200' },
  PREPARING: { label: 'Preparing', color: 'bg-indigo-100 text-indigo-800 border border-indigo-200' },
  BILL_APPROVAL: { label: 'Bill Approval', color: 'bg-orange-100 text-orange-800 border border-orange-300' },
  CONFIRMED: { label: 'Confirmed', color: 'bg-emerald-100 text-emerald-800 border border-emerald-200' },
  OUT_FOR_DELIVERY: { label: 'Out for Delivery', color: 'bg-purple-100 text-purple-800 border border-purple-200' },
  DELIVERED: { label: 'Delivered', color: 'bg-brand-100 text-brand-900 border border-brand-200' },
  REJECTED: { label: 'Rejected', color: 'bg-red-100 text-red-800 border border-red-200' },
  CANCELLED: { label: 'Cancelled', color: 'bg-slate-100 text-slate-700 border border-slate-200' },
};

export const ORDER_STEPS = [
  'PENDING',
  'ACCEPTED',
  'PREPARING',
  'BILL_APPROVAL',
  'CONFIRMED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export const CATEGORY_FALLBACK_IMAGES = {
  'fresh-vegetables': '/images/cat-vegetables.jpg',
  'seasonal-fruits': '/images/cat-fruits.jpg',
  'dairy-eggs': '/images/cat-dairy.jpg',
  'rice-dal-atta': '/images/cat-grains.jpg',
  'oils-spices': '/images/cat-spices.jpg',
  'snacks-beverages': '/images/cat-snacks.jpg',
};
