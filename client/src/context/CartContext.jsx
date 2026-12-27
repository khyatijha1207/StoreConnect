import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const EMPTY_CART = {
  shopId: null,
  shop: null,
  items: [],
  subtotal: 0,
  deliveryFee: 0,
  estimatedTotal: 0,
  itemCount: 0,
};

export function CartProvider({ children }) {
  const { user, mustChangePassword } = useAuth();
  const [cart, setCart] = useState(EMPTY_CART);
  const [loading, setLoading] = useState(false);

  const fetchCart = useCallback(async () => {
    if (!user || user.role !== 'CUSTOMER' || mustChangePassword) {
      setCart(EMPTY_CART);
      return;
    }
    try {
      setLoading(true);
      const { data } = await api.get('/cart');
      setCart(data.cart || EMPTY_CART);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [user, mustChangePassword]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const addToCart = async (productId, requestedQuantity = 1, replaceShop = false) => {
    if (!user) {
      toast.error('Please log in to add groceries to your cart.');
      return { ok: false, requireLogin: true };
    }
    if (user.role !== 'CUSTOMER') {
      toast.error('Switch to a Customer account to place orders.');
      return { ok: false };
    }
    try {
      const { data } = await api.post('/cart/items', {
        productId,
        requestedQuantity,
        replaceShop,
      });
      setCart(data.cart);
      toast.success(data.message || 'Added to cart');
      return { ok: true, cart: data.cart };
    } catch (err) {
      if (err?.response?.data?.code === 'DIFFERENT_SHOP_CART') {
        return { ok: false, differentShop: true, message: err.response.data.message };
      }
      toast.error(getErrorMessage(err));
      return { ok: false };
    }
  };

  const updateQuantity = async (productId, requestedQuantity) => {
    try {
      const { data } = await api.patch(`/cart/items/${productId}`, { requestedQuantity });
      setCart(data.cart);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const removeItem = async (productId) => {
    try {
      const { data } = await api.delete(`/cart/items/${productId}`);
      setCart(data.cart);
      toast.success('Item removed');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const clearCart = async () => {
    try {
      const { data } = await api.delete('/cart');
      setCart(data.cart);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        itemCount: cart.itemCount || 0,
        fetchCart,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
