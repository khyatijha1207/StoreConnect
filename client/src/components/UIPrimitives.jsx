import { useState, useEffect, useRef } from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import { ORDER_STATUS_META, formatDateTime } from '../utils/format';

export function StatusBadge({ status }) {
  const meta = ORDER_STATUS_META[status] || {
    label: status || 'Unknown',
    color: 'bg-slate-100 text-slate-700 border border-slate-200',
  };
  return <span className={`badge ${meta.color}`}>{meta.label}</span>;
}

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'brand' }) {
  const toneClasses = {
    brand: 'bg-brand-50 text-brand-800 border-brand-100',
    lime: 'bg-lime-50 text-lime-700 border-lime-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    sky: 'bg-sky-50 text-sky-700 border-sky-200',
  };
  return (
    <div className="card p-5 transition hover:shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
          <p className="mt-2 font-display text-2xl font-extrabold text-brand-950">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 items-center justify-center rounded-xl border ${toneClasses[tone] || toneClasses.brand}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}

export function SkeletonCard({ rows = 3 }) {
  return (
    <div className="card p-5 animate-pulse space-y-3">
      <div className="h-4 w-2/3 rounded bg-cream-200" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-3 w-full rounded bg-cream-200" />
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card flex flex-col items-center justify-center py-14 px-6 text-center">
      {Icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <Icon className="h-7 w-7" />
        </div>
      )}
      <h3 className="text-lg font-bold text-brand-950">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-cream-200">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold text-brand-950">{title}</h3>
          <button onClick={onCancel} className="rounded-lg p-1 text-slate-400 hover:bg-cream-100 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button onClick={onCancel} className="btn-secondary">
            {cancelLabel}
          </button>
          <button onClick={onConfirm} className={variant === 'danger' ? 'btn-danger' : 'btn-primary'}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  const load = async () => {
    try {
      const { data } = await api.get('/notifications');
      setItems(data.notifications || []);
      setUnread(data.unreadCount || 0);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    load();
    const socket = getSocket();
    if (socket) {
      const onNew = (notif) => {
        setItems((prev) => [notif, ...prev].slice(0, 40));
        setUnread((u) => u + 1);
      };
      socket.on('notification:new', onNew);
      return () => socket.off('notification:new', onNew);
    }
    return undefined;
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnread(0);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-cream-300 bg-white text-slate-700 transition hover:bg-brand-50 hover:text-brand-800"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-cream-200 bg-white shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-cream-200 px-4 py-3 bg-cream-50">
            <span className="text-sm font-bold text-brand-950">Notifications</span>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-cream-100">
            {items.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">You&apos;re all caught up!</p>
            ) : (
              items.map((n) => (
                <div
                  key={n._id}
                  className={`px-4 py-3 text-sm ${n.isRead ? 'bg-white' : 'bg-brand-50/50'}`}
                >
                  <p className="font-semibold text-brand-950">{n.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
