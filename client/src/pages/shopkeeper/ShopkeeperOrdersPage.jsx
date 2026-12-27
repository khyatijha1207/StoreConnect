import { useState, useEffect, useCallback } from 'react';
import { Scale, Check, X, Truck, PackageCheck, ClipboardList } from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { SHOPKEEPER_NAV } from './ShopkeeperDashboard';
import { StatusBadge, EmptyState } from '../../components/UIPrimitives';
import { api, getErrorMessage } from '../../services/api';
import { getSocket } from '../../services/socket';
import { formatINR, formatDateTime } from '../../utils/format';

export function ShopkeeperOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [weighOrder, setWeighOrder] = useState(null);
  const [weights, setWeights] = useState({});
  const [billNote, setBillNote] = useState('');

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/orders/shop?limit=50');
      setOrders(data.orders || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
    const socket = getSocket();
    if (socket) {
      const refresh = (o) => {
        if (o?.orderNumber) toast(`New/Updated order: ${o.orderNumber}`, { icon: '🛒' });
        loadOrders();
      };
      socket.on('order:new', refresh);
      socket.on('order:bill_responded', refresh);
      return () => {
        socket.off('order:new', refresh);
        socket.off('order:bill_responded', refresh);
      };
    }
    return undefined;
  }, [loadOrders]);

  const updateStatus = async (orderId, status, note = '') => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status, note });
      toast.success(`Order moved to ${status.replace(/_/g, ' ')}`);
      loadOrders();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openWeighModal = (order) => {
    const init = {};
    for (const item of order.items) {
      init[item.productId] = item.actualQuantity ?? item.requestedQuantity;
    }
    setWeights(init);
    setBillNote('');
    setWeighOrder(order);
  };

  const submitRevisedBill = async (e) => {
    e.preventDefault();
    try {
      const items = weighOrder.items.map((i) => ({
        productId: i.productId,
        actualQuantity: Number(weights[i.productId]),
      }));
      await api.post(`/orders/${weighOrder._id}/revise-bill`, { items, note: billNote });
      toast.success('Actual weights submitted! Customer notified if total changed.');
      setWeighOrder(null);
      loadOrders();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <DashboardLayout
      title="Orders & Actual-Weight Billing"
      subtitle="Accept orders, update weighed quantities, generate final bills & manage deliveries"
      navItems={SHOPKEEPER_NAV}
    >
      {loading ? (
        <p className="py-12 text-center text-slate-500 text-sm">Loading incoming orders...</p>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No orders received yet"
          description="Incoming customer orders will appear here in real time via Socket.IO."
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order._id} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-cream-50 px-5 py-4 border-b border-cream-200">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-extrabold text-brand-950">{order.orderNumber}</h3>
                    <StatusBadge status={order.orderStatus} />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Customer: <span className="font-semibold text-slate-700">{order.customerId?.name}</span> · {formatDateTime(order.createdAt)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Deliver to: {order.deliveryAddress?.line1}, {order.deliveryAddress?.area} {order.deliveryAddress?.pincode}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-xl font-extrabold text-brand-900">{formatINR(order.finalTotal)}</p>
                  <p className="text-[11px] text-slate-500">Payment: {order.paymentMethod} ({order.paymentStatus})</p>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="rounded-xl border border-cream-200 bg-white p-3">
                      <p className="font-bold text-brand-950">{item.nameSnapshot}</p>
                      <p className="text-slate-600">
                        Req: {item.requestedQuantity} {item.unit}
                        {item.actualQuantity !== null && ` · Actual: ${item.actualQuantity} ${item.unit}`}
                      </p>
                      <p className="font-semibold text-brand-800 mt-0.5">{formatINR(item.finalLineTotal)}</p>
                    </div>
                  ))}
                </div>

                {/* Action buttons driven strictly by state machine */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {order.orderStatus === 'PENDING' && (
                    <>
                      <button onClick={() => updateStatus(order._id, 'ACCEPTED')} className="btn-primary !py-2 !text-xs">
                        <Check className="h-3.5 w-3.5" /> Accept Order
                      </button>
                      <button onClick={() => updateStatus(order._id, 'REJECTED', 'Item unavailable')} className="btn-danger !py-2 !text-xs">
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    </>
                  )}
                  {order.orderStatus === 'ACCEPTED' && (
                    <button onClick={() => updateStatus(order._id, 'PREPARING')} className="btn-primary !py-2 !text-xs">
                      Start Preparing
                    </button>
                  )}
                  {['ACCEPTED', 'PREPARING'].includes(order.orderStatus) && (
                    <button onClick={() => openWeighModal(order)} className="btn-accent !py-2 !text-xs">
                      <Scale className="h-3.5 w-3.5" /> Update Actual Weights & Final Bill
                    </button>
                  )}
                  {order.orderStatus === 'PREPARING' && (
                    <button onClick={() => updateStatus(order._id, 'CONFIRMED')} className="btn-secondary !py-2 !text-xs">
                      Confirm (Weights Match)
                    </button>
                  )}
                  {order.orderStatus === 'BILL_APPROVAL' && (
                    <span className="badge bg-orange-100 text-orange-800 border border-orange-300 py-1.5 px-3">
                      Waiting for customer to approve revised bill ({formatINR(order.finalTotal)})
                    </span>
                  )}
                  {order.orderStatus === 'CONFIRMED' && (
                    <button onClick={() => updateStatus(order._id, 'OUT_FOR_DELIVERY')} className="btn-primary !py-2 !text-xs">
                      <Truck className="h-3.5 w-3.5" /> Mark Out for Delivery
                    </button>
                  )}
                  {order.orderStatus === 'OUT_FOR_DELIVERY' && (
                    <button onClick={() => updateStatus(order._id, 'DELIVERED')} className="btn-primary !bg-emerald-700 !py-2 !text-xs">
                      <PackageCheck className="h-3.5 w-3.5" /> Mark Delivered
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Actual-weight billing modal */}
      {weighOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <form onSubmit={submitRevisedBill} className="w-full max-w-lg card p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-brand-950">
              Update Actual Weights — {weighOrder.orderNumber}
            </h3>
            <p className="text-xs text-slate-500">
              Server recalculates each line total using the locked unit price snapshot. If totals change, the order moves to BILL_APPROVAL.
            </p>
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {weighOrder.items.map((item) => (
                <div key={item.productId} className="flex items-center justify-between gap-3 rounded-xl border border-cream-200 p-3">
                  <div>
                    <p className="text-sm font-bold text-brand-950">{item.nameSnapshot}</p>
                    <p className="text-xs text-slate-500">
                      Requested: {item.requestedQuantity} {item.unit} ({formatINR(item.unitPriceSnapshot)}/{item.unitSize}{item.unit})
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={weights[item.productId] ?? ''}
                      onChange={(e) => setWeights({ ...weights, [item.productId]: e.target.value })}
                      className="input-field w-24 text-right !py-1.5"
                    />
                    <span className="text-xs font-bold text-slate-600 w-7">{item.unit}</span>
                  </div>
                </div>
              ))}
            </div>
            <input
              value={billNote}
              onChange={(e) => setBillNote(e.target.value)}
              placeholder="Note for customer (e.g., Fresh tomato pack weighed 560g)"
              className="input-field"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setWeighOrder(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Generate Final Bill</button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
