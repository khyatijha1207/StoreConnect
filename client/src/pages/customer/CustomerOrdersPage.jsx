import { useState, useEffect, useCallback } from 'react';
import { ClipboardList, Check, X, Scale, Star, MessageSquareWarning } from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { StatusBadge, EmptyState } from '../../components/UIPrimitives';
import { CUSTOMER_NAV } from './CustomerDashboard';
import { api, getErrorMessage } from '../../services/api';
import { getSocket } from '../../services/socket';
import { formatINR, formatDateTime, ORDER_STEPS } from '../../utils/format';

export function CustomerOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewOrder, setReviewOrder] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const [complaintOrder, setComplaintOrder] = useState(null);
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintDesc, setComplaintDesc] = useState('');

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/orders/my?limit=50');
      setOrders(data.orders || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
    const socket = getSocket();
    if (socket) {
      const refresh = () => loadOrders();
      socket.on('order:status_updated', refresh);
      socket.on('order:bill_revised', (order) => {
        toast(`Revised bill received for ${order.orderNumber}!`, { icon: '⚖️' });
        loadOrders();
      });
      return () => {
        socket.off('order:status_updated', refresh);
        socket.off('order:bill_revised');
      };
    }
    return undefined;
  }, [loadOrders]);

  const decideBill = async (orderId, decision) => {
    try {
      await api.post(`/orders/${orderId}/bill-decision`, { decision });
      toast.success(
        decision === 'APPROVE'
          ? 'Revised bill approved! Your order is confirmed.'
          : 'Revised bill rejected and order cancelled. Stock restored.'
      );
      loadOrders();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const cancelOrder = async (orderId) => {
    try {
      await api.post(`/orders/${orderId}/cancel`, { reason: 'Cancelled by customer' });
      toast.success('Order cancelled and stock restored.');
      loadOrders();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      await api.post('/reviews', { orderId: reviewOrder._id, rating, comment });
      toast.success('Thank you for reviewing this store!');
      setReviewOrder(null);
      setComment('');
      setRating(5);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const submitComplaint = async (e) => {
    e.preventDefault();
    try {
      await api.post('/complaints', {
        type: 'COMPLAINT',
        orderId: complaintOrder?._id,
        shopId: complaintOrder?.shopId?._id,
        subject: complaintSubject,
        description: complaintDesc,
      });
      toast.success('Complaint submitted to StoreConnect Administrator.');
      setComplaintOrder(null);
      setComplaintSubject('');
      setComplaintDesc('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <DashboardLayout
      title="My Orders & Revised Bills"
      subtitle="Live status tracking, exact-weight bill approvals, reviews & support"
      navItems={CUSTOMER_NAV}
    >
      {loading ? (
        <p className="py-12 text-center text-slate-500 text-sm">Loading orders...</p>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No orders yet"
          description="When you place grocery orders from nearby stores, you can track them and approve bills here."
        />
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const currentIdx = ORDER_STEPS.indexOf(order.orderStatus);
            const isTerminal = ['CANCELLED', 'REJECTED'].includes(order.orderStatus);

            return (
              <div key={order._id} className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-cream-50 px-5 py-4 border-b border-cream-200">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-extrabold text-brand-950">{order.orderNumber}</h3>
                      <StatusBadge status={order.orderStatus} />
                      <span className="badge bg-white border border-cream-300 text-slate-600">{order.paymentMethod}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {order.shopId?.shopName} · Placed {formatDateTime(order.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-xl font-extrabold text-brand-900">{formatINR(order.finalTotal)}</p>
                    {Math.abs(order.finalTotal - order.estimatedTotal) > 0.01 && (
                      <p className="text-[11px] text-orange-700 font-semibold">
                        Est. was {formatINR(order.estimatedTotal)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  {/* Status progress stepper */}
                  {!isTerminal && (
                    <div className="flex items-center overflow-x-auto gap-2 pb-1">
                      {ORDER_STEPS.map((step, idx) => {
                        const done = idx <= currentIdx;
                        return (
                          <div key={step} className="flex items-center gap-2 shrink-0">
                            <span
                              className={`h-6 px-2.5 rounded-full text-[10px] font-bold flex items-center ${
                                done ? 'bg-brand-800 text-white' : 'bg-cream-200 text-slate-500'
                              }`}
                            >
                              {step.replace(/_/g, ' ')}
                            </span>
                            {idx < ORDER_STEPS.length - 1 && (
                              <span className={`w-4 h-0.5 ${idx < currentIdx ? 'bg-brand-700' : 'bg-cream-300'}`} />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Revised Bill Approval Box */}
                  {order.orderStatus === 'BILL_APPROVAL' && order.billApprovalStatus === 'PENDING' && (
                    <div className="rounded-2xl border-2 border-orange-300 bg-orange-50 p-4 sm:p-5 space-y-3">
                      <div className="flex items-center gap-2 text-orange-900 font-extrabold">
                        <Scale className="h-5 w-5" /> Revised Final Bill Needs Your Approval
                      </div>
                      <p className="text-xs text-orange-800">
                        Your store weighed the items and recalculated the final total using the locked price snapshot.
                        {order.billRevisionNote && ` Note: "${order.billRevisionNote}"`}
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <button
                          onClick={() => decideBill(order._id, 'APPROVE')}
                          className="btn-primary !bg-emerald-700 hover:!bg-emerald-800"
                        >
                          <Check className="h-4 w-4" /> Approve {formatINR(order.finalTotal)}
                        </button>
                        <button onClick={() => decideBill(order._id, 'REJECT')} className="btn-danger">
                          <X className="h-4 w-4" /> Reject & Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Items table comparing requested vs actual */}
                  <div className="overflow-x-auto rounded-xl border border-cream-200">
                    <table className="w-full text-xs">
                      <thead className="bg-cream-50 text-slate-500 uppercase">
                        <tr>
                          <th className="px-4 py-2.5 text-left">Item</th>
                          <th className="px-3 py-2.5 text-right">Requested</th>
                          <th className="px-3 py-2.5 text-right">Actual</th>
                          <th className="px-3 py-2.5 text-right">Est.</th>
                          <th className="px-4 py-2.5 text-right">Final</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-cream-100">
                        {order.items.map((item, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-2.5 font-semibold text-brand-950">{item.nameSnapshot}</td>
                            <td className="px-3 py-2.5 text-right text-slate-600">{item.requestedQuantity} {item.unit}</td>
                            <td className="px-3 py-2.5 text-right font-bold text-brand-900">
                              {item.actualQuantity !== null ? `${item.actualQuantity} ${item.unit}` : '—'}
                            </td>
                            <td className="px-3 py-2.5 text-right text-slate-500">{formatINR(item.estimatedLineTotal)}</td>
                            <td className="px-4 py-2.5 text-right font-bold text-brand-950">{formatINR(item.finalLineTotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {['PENDING', 'ACCEPTED'].includes(order.orderStatus) && (
                      <button onClick={() => cancelOrder(order._id)} className="btn-secondary !text-red-600 !text-xs !py-1.5">
                        Cancel Order
                      </button>
                    )}
                    {order.orderStatus === 'DELIVERED' && (
                      <button onClick={() => setReviewOrder(order)} className="btn-secondary !text-xs !py-1.5">
                        <Star className="h-3.5 w-3.5 text-amber-500" /> Rate Store
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setComplaintOrder(order);
                        setComplaintSubject(`Issue with order ${order.orderNumber}`);
                      }}
                      className="btn-secondary !text-xs !py-1.5"
                    >
                      <MessageSquareWarning className="h-3.5 w-3.5" /> Report Issue
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Review modal */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <form onSubmit={submitReview} className="w-full max-w-md card p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-brand-950">Rate {reviewOrder.shopId?.shopName}</h3>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => setRating(n)}
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                    n <= rating ? 'bg-harvest-400 border-harvest-500 text-brand-950 font-bold' : 'bg-white border-cream-300 text-slate-400'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your delivery & freshness experience..."
              className="input-field"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewOrder(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Submit Review</button>
            </div>
          </form>
        </div>
      )}

      {/* Complaint modal */}
      {complaintOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <form onSubmit={submitComplaint} className="w-full max-w-md card p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-brand-950">Submit Order Complaint</h3>
            <input
              required
              value={complaintSubject}
              onChange={(e) => setComplaintSubject(e.target.value)}
              className="input-field"
              placeholder="Subject"
            />
            <textarea
              required
              minLength={10}
              rows={4}
              value={complaintDesc}
              onChange={(e) => setComplaintDesc(e.target.value)}
              className="input-field"
              placeholder="Describe the issue in detail..."
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setComplaintOrder(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Send Complaint</button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
