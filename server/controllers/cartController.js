import { Cart, Product, Shop, APPROVAL_STATUS } from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { calculateLineTotal, roundMoney } from '../utils/units.js';

async function buildCartResponse(customerId) {
  const cart = await Cart.findOne({ customerId })
    .populate('shopId', 'shopName address.area deliveryFee minOrderAmount isOpen avgDeliveryMins')
    .populate({
      path: 'items.productId',
      select: 'name brand price unit unitSize stock image isAvailable isWeighable catalogKey shopId',
    });

  if (!cart || cart.items.length === 0) {
    return {
      shopId: null,
      shop: null,
      items: [],
      subtotal: 0,
      deliveryFee: 0,
      estimatedTotal: 0,
      itemCount: 0,
    };
  }

  const validItems = cart.items.filter((i) => i.productId);
  let subtotal = 0;
  const items = validItems.map((i) => {
    const p = i.productId;
    const estimatedLineTotal = calculateLineTotal(p.price, p.unitSize, i.requestedQuantity);
    subtotal += estimatedLineTotal;
    return {
      productId: p._id,
      name: p.name,
      brand: p.brand,
      image: p.image,
      catalogKey: p.catalogKey,
      unit: p.unit,
      unitSize: p.unitSize,
      unitPrice: p.price,
      stock: p.stock,
      isAvailable: p.isAvailable,
      isWeighable: p.isWeighable,
      requestedQuantity: i.requestedQuantity,
      estimatedLineTotal,
    };
  });

  const deliveryFee = cart.shopId?.deliveryFee || 0;
  return {
    shopId: cart.shopId?._id || null,
    shop: cart.shopId || null,
    items,
    subtotal: roundMoney(subtotal),
    deliveryFee: roundMoney(deliveryFee),
    estimatedTotal: roundMoney(subtotal + deliveryFee),
    itemCount: items.length,
  };
}

export const getCart = asyncHandler(async (req, res) => {
  const cart = await buildCartResponse(req.user._id);
  res.json({ success: true, cart });
});

export const addToCart = asyncHandler(async (req, res) => {
  const { productId, requestedQuantity, replaceShop } = req.body;
  const product = await Product.findById(productId);
  if (!product || !product.isAvailable) {
    throw new AppError('Product is currently unavailable.', 404, 'PRODUCT_UNAVAILABLE');
  }

  const shop = await Shop.findOne({ _id: product.shopId, approvalStatus: APPROVAL_STATUS.APPROVED });
  if (!shop) {
    throw new AppError('This store is not currently approved for orders.', 400, 'SHOP_UNAVAILABLE');
  }
  if (product.stock < requestedQuantity) {
    throw new AppError(
      `Only ${product.stock} ${product.unit} available in stock.`,
      409,
      'INSUFFICIENT_STOCK'
    );
  }

  let cart = await Cart.findOne({ customerId: req.user._id });
  if (!cart) {
    cart = new Cart({ customerId: req.user._id, shopId: shop._id, items: [] });
  }

  // Enforce single selected store per order
  if (cart.shopId && String(cart.shopId) !== String(shop._id) && cart.items.length > 0) {
    if (!replaceShop) {
      throw new AppError(
        'Your cart contains items from another store. Confirm to replace your cart with this store.',
        409,
        'DIFFERENT_SHOP_CART'
      );
    }
    cart.items = [];
    cart.shopId = shop._id;
  } else {
    cart.shopId = shop._id;
  }

  const existing = cart.items.find((i) => String(i.productId) === String(product._id));
  if (existing) {
    const newQty = Number((existing.requestedQuantity + requestedQuantity).toFixed(3));
    if (newQty > product.stock) {
      throw new AppError(
        `Cannot exceed available stock (${product.stock} ${product.unit}).`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }
    existing.requestedQuantity = newQty;
  } else {
    cart.items.push({
      productId: product._id,
      requestedQuantity,
      unit: product.unit,
    });
  }

  await cart.save();
  const formatted = await buildCartResponse(req.user._id);
  res.json({ success: true, cart: formatted, message: `Added ${product.name} to cart.` });
});

export const updateCartItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { requestedQuantity } = req.body;

  const cart = await Cart.findOne({ customerId: req.user._id });
  if (!cart) throw new AppError('Cart not found.', 404, 'NOT_FOUND');

  if (requestedQuantity <= 0) {
    cart.items = cart.items.filter((i) => String(i.productId) !== String(productId));
  } else {
    const product = await Product.findById(productId);
    if (!product || product.stock < requestedQuantity) {
      throw new AppError(
        `Only ${product?.stock ?? 0} ${product?.unit ?? ''} available in stock.`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }
    const item = cart.items.find((i) => String(i.productId) === String(productId));
    if (!item) throw new AppError('Item not found in cart.', 404, 'NOT_FOUND');
    item.requestedQuantity = requestedQuantity;
  }

  if (cart.items.length === 0) cart.shopId = null;
  await cart.save();

  const formatted = await buildCartResponse(req.user._id);
  res.json({ success: true, cart: formatted });
});

export const removeCartItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const cart = await Cart.findOne({ customerId: req.user._id });
  if (!cart) return res.json({ success: true, cart: await buildCartResponse(req.user._id) });

  cart.items = cart.items.filter((i) => String(i.productId) !== String(productId));
  if (cart.items.length === 0) cart.shopId = null;
  await cart.save();

  res.json({ success: true, cart: await buildCartResponse(req.user._id) });
});

export const clearCart = asyncHandler(async (req, res) => {
  await Cart.findOneAndUpdate(
    { customerId: req.user._id },
    { $set: { shopId: null, items: [] } },
    { upsert: true }
  );
  res.json({ success: true, cart: await buildCartResponse(req.user._id) });
});
