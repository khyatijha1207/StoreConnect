import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Minus, Plus, ShoppingCart, ArrowRightLeft, MapPin, Banknote, CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';
import { PublicLayout } from '../../layouts/PublicLayout';
import { EmptyState } from '../../components/UIPrimitives';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { api, getErrorMessage } from '../../services/api';
import { formatINR, formatUnitLabel, resolveImageUrl } from '../../utils/format';

export function CartPage() {
  const { cart, updateQuantity, removeItem, clearCart, fetchCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [paymentConfig, setPaymentConfig] = useState({ codAvailable: true, onlinePayment: { configured: false } });
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [address, setAddress] = useState({
    label: 'Home',
    line1: user?.addresses?.[0]?.line1 || '',
    area: user?.addresses?.[0]?.area || user?.preferredLocation?.area || 'Indiranagar',
    city: user?.addresses?.[0]?.city || 'Bengaluru',
    pincode: user?.addresses?.[0]?.pincode || '560038',
  });
  const [notes, setNotes] = useState('');
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    api.get('/orders/payment-config').then(({ data }) => setPaymentConfig(data)).catch(() => {});
  }, []);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!address.line1.trim()) {
      toast.error('Please enter your delivery street address.');
      return;
    }
    try {
      setPlacing(true);
      const { data } = await api.post('/orders', {
        deliveryAddress: address,
        notes,
        paymentMethod,
      });
      await fetchCart();
      toast.success(`Order ${data.order.orderNumber} placed successfully!`);
      navigate('/customer/orders');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPlacing(false);
    }
  };

  if (!cart.items || cart.items.length === 0) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
          <EmptyState
            icon={ShoppingCart}
            title="Your grocery cart is empty"
            description="Browse fresh vegetables, grains, dairy and daily essentials from approved neighborhood Kirana stores."
            action={<Link to="/shop" className="btn-primary">Start Shopping</Link>}
          />
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 grid lg:grid-cols-12 gap-8 items-start">
        {/* Cart items */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-950">Your Grocery Cart</h1>
              <p className="text-sm text-slate-500">
                Fulfilled by <span className="font-bold text-brand-800">{cart.shop?.shopName}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link to="/compare" className="btn-secondary !py-1.5 !px-3 !text-xs">
                <ArrowRightLeft className="h-3.5 w-3.5" /> Compare Cart Total
              </Link>
              <button onClick={clearCart} className="text-xs font-semibold text-red-600 hover:underline px-2">
                Clear Cart
              </button>
            </div>
          </div>

          <div className="card divide-y divide-cream-100">
            {cart.items.map((item) => {
              const step = item.unit === 'g' || item.unit === 'ml' ? 50 : item.unit === 'pcs' ? 1 : 0.5;
              return (
                <div key={item.productId} className="p-4 sm:p-5 flex items-center gap-4">
                  <img
                    src={resolveImageUrl(item.image)}
                    alt={item.name}
                    className="h-16 w-16 sm:h-20 sm:w-20 rounded-xl object-cover bg-cream-200 shrink-0"
                    onError={(e) => {
                      e.currentTarget.src = '/images/cat-vegetables.jpg';
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-brand-950 truncate">{item.name}</h3>
                    <p className="text-xs text-slate-500">
                      {formatINR(item.unitPrice)} / {formatUnitLabel(item.unitSize, item.unit)}
                      {item.isWeighable && (
                        <span className="ml-2 badge bg-amber-100 text-amber-800 !text-[10px]">Weighable</span>
                      )}
                    </p>
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="inline-flex items-center rounded-xl border border-cream-300 bg-cream-50">
                        <button
                          onClick={() => updateQuantity(item.productId, Number((item.requestedQuantity - step).toFixed(2)))}
                          className="p-1.5 text-brand-900 hover:bg-cream-200 rounded-l-xl"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 text-xs font-extrabold text-brand-950">
                          {item.requestedQuantity} {item.unit}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.productId, Number((item.requestedQuantity + step).toFixed(2)))}
                          className="p-1.5 text-brand-900 hover:bg-cream-200 rounded-r-xl"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        onClick={() => removeItem(item.productId)}
                        className="text-slate-400 hover:text-red-600 p-1"
                        title="Remove"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-display text-lg font-extrabold text-brand-900">
                      {formatINR(item.estimatedLineTotal)}
                    </p>
                    <p className="text-[11px] text-slate-400">estimated</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Checkout form */}
        <form onSubmit={handleCheckout} className="lg:col-span-5 card p-6 space-y-5 sticky top-24">
          <h2 className="text-xl font-extrabold text-brand-950">Checkout Summary</h2>

          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-brand-700" /> Delivery Address
            </p>
            <input
              required
              value={address.line1}
              onChange={(e) => setAddress({ ...address, line1: e.target.value })}
              placeholder="House / Flat No., Street Address"
              className="input-field"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={address.area}
                onChange={(e) => setAddress({ ...address, area: e.target.value })}
                placeholder="Area / Locality"
                className="input-field"
              />
              <input
                value={address.pincode}
                onChange={(e) => setAddress({ ...address, pincode: e.target.value })}
                placeholder="Pincode"
                className="input-field"
              />
            </div>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery instructions (optional)"
              className="input-field"
            />
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-600">Payment Method</p>
            <label className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer ${paymentMethod === 'COD' ? 'border-brand-700 bg-brand-50' : 'border-cream-300 bg-white'}`}>
              <input type="radio" name="pm" checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} />
              <Banknote className="h-4 w-4 text-brand-800" />
              <div className="text-xs">
                <p className="font-bold text-brand-950">Cash on Delivery (Active)</p>
                <p className="text-slate-500">Pay exact approved bill on doorstep delivery</p>
              </div>
            </label>
            <label className={`flex items-center gap-3 rounded-xl border p-3 ${paymentConfig.onlinePayment?.configured ? 'cursor-pointer border-cream-300' : 'opacity-60 cursor-not-allowed border-cream-200 bg-cream-50'}`}>
              <input
                type="radio"
                name="pm"
                disabled={!paymentConfig.onlinePayment?.configured}
                checked={paymentMethod === 'ONLINE'}
                onChange={() => setPaymentMethod('ONLINE')}
              />
              <CreditCard className="h-4 w-4 text-slate-600" />
              <div className="text-xs">
                <p className="font-bold text-slate-800">
                  Online Payment ({paymentConfig.onlinePayment?.configured ? 'Razorpay Ready' : 'Not Configured'})
                </p>
                <p className="text-slate-500">
                  {paymentConfig.onlinePayment?.configured
                    ? 'Pay via UPI / Card / NetBanking'
                    : 'Add Razorpay API keys in server/.env to enable'}
                </p>
              </div>
            </label>
          </div>

          <div className="border-t border-cream-200 pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Estimated Subtotal</span>
              <span className="font-semibold">{formatINR(cart.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span className="font-semibold">{cart.deliveryFee > 0 ? formatINR(cart.deliveryFee) : 'FREE'}</span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-brand-950 pt-2 border-t border-cream-200">
              <span>Estimated Total</span>
              <span>{formatINR(cart.estimatedTotal)}</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Note: Weighable items may be adjusted by the shopkeeper. You must approve any revised final bill before delivery.
            </p>
          </div>

          <button type="submit" disabled={placing} className="btn-primary w-full !py-3">
            {placing ? 'Placing Order...' : `Place Order · ${formatINR(cart.estimatedTotal)}`}
          </button>
        </form>
      </div>
    </PublicLayout>
  );
}
