import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User, Shop, Category, Product, ROLES } from '../models/index.js';
import { hashPassword } from '../utils/password.js';

const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/storeconnect_test_suite';
process.env.NODE_ENV = 'test';
process.env.AI_SERVICE_URL = 'http://127.0.0.1:59999'; // Deliberately unreachable to verify graceful fallback

let server;
let baseUrl;
let adminToken;
let shopkeeper1Token;
let shopkeeper2Token;
let customerToken;
let shop1Id;
let shop2Id;
let categoryId;
let product1Id;
let product2Id;
let placedOrderId;

async function req(method, path, body = undefined, token = undefined) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('StoreConnect End-to-End Security, Billing & Marketplace Suite', () => {
  before(async () => {
    await connectDB(TEST_MONGO_URI);
    // Clean isolated test DB only
    const db = (await import('mongoose')).default.connection.db;
    await db.dropDatabase();

    // Seed initial Super Admin in test DB
    const adminHash = await hashPassword('Admin@Test2026!');
    await User.create({
      name: 'Test Super Admin',
      email: 'admin@storeconnect.test',
      passwordHash: adminHash,
      role: ROLES.SUPER_ADMIN,
      isActive: true,
      mustChangePassword: false,
    });

    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}/api`;
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    const db = (await import('mongoose')).default.connection.db;
    await db.dropDatabase();
    await disconnectDB();
  });

  it('blocks public self-registration endpoint', async () => {
    const res = await req('POST', '/auth/register', {
      name: 'Hacker',
      email: 'hacker@test.com',
      password: 'Password@123',
      role: 'SUPER_ADMIN',
    });
    assert.equal(res.status, 404);
  });

  it('logs in Super Admin and never exposes passwordHash', async () => {
    const res = await req('POST', '/auth/login', {
      email: 'admin@storeconnect.test',
      password: 'Admin@Test2026!',
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.equal(res.data.user.passwordHash, undefined);
    adminToken = res.data.token;
  });

  it('creates Customer & Shopkeepers with one-time temporary passwords', async () => {
    const cRes = await req(
      'POST',
      '/admin/users',
      { name: 'Priya Customer', email: 'priya@test.com', phone: '9000000001', role: 'CUSTOMER' },
      adminToken
    );
    assert.equal(cRes.status, 201);
    assert.ok(cRes.data.temporaryPassword);
    assert.equal(cRes.data.user.mustChangePassword, true);

    // Ensure GET /admin/users never exposes temp password or passwordHash
    const listRes = await req('GET', '/admin/users', undefined, adminToken);
    assert.equal(listRes.status, 200);
    const priyaInList = listRes.data.users.find((u) => u.email === 'priya@test.com');
    assert.equal(priyaInList.passwordHash, undefined);
    assert.equal(priyaInList.temporaryPassword, undefined);

    // Login with temp password -> mustChangePassword = true -> business APIs BLOCKED
    const tempLogin = await req('POST', '/auth/login', {
      email: 'priya@test.com',
      password: cRes.data.temporaryPassword,
    });
    assert.equal(tempLogin.status, 200);
    assert.equal(tempLogin.data.mustChangePassword, true);

    const blockedCart = await req('GET', '/cart', undefined, tempLogin.data.token);
    assert.equal(blockedCart.status, 403);
    assert.equal(blockedCart.data.code, 'PASSWORD_CHANGE_REQUIRED');

    // Change password to permanent password
    const pwdChange = await req(
      'POST',
      '/auth/change-password',
      { currentPassword: cRes.data.temporaryPassword, newPassword: 'Customer@2026!' },
      tempLogin.data.token
    );
    assert.equal(pwdChange.status, 200);
    assert.equal(pwdChange.data.mustChangePassword, false);
    customerToken = pwdChange.data.token;

    // Create two shopkeepers and complete first login
    const s1 = await req(
      'POST',
      '/admin/users',
      {
        name: 'Ramesh Owner',
        email: 'ramesh@test.com',
        role: 'SHOPKEEPER',
        shopName: 'Green Basket Kirana',
        shopArea: 'Indiranagar',
        shopCity: 'Bengaluru',
      },
      adminToken
    );
    shop1Id = s1.data.shop._id;
    const s1Login = await req('POST', '/auth/login', { email: 'ramesh@test.com', password: s1.data.temporaryPassword });
    const s1Change = await req('POST', '/auth/change-password', { currentPassword: s1.data.temporaryPassword, newPassword: 'ShopOne@2026!' }, s1Login.data.token);
    shopkeeper1Token = s1Change.data.token;

    const s2 = await req(
      'POST',
      '/admin/users',
      {
        name: 'Suresh Owner',
        email: 'suresh@test.com',
        role: 'SHOPKEEPER',
        shopName: 'Sunrise Mart',
        shopArea: 'Koramangala',
        shopCity: 'Bengaluru',
      },
      adminToken
    );
    shop2Id = s2.data.shop._id;
    const s2Login = await req('POST', '/auth/login', { email: 'suresh@test.com', password: s2.data.temporaryPassword });
    const s2Change = await req('POST', '/auth/change-password', { currentPassword: s2.data.temporaryPassword, newPassword: 'ShopTwo@2026!' }, s2Login.data.token);
    shopkeeper2Token = s2Change.data.token;
  });

  it('enforces RBAC — blocks unauthorized cross-role API access', async () => {
    assert.equal((await req('GET', '/admin/stats', undefined, customerToken)).status, 403);
    assert.equal((await req('GET', '/admin/stats', undefined, shopkeeper1Token)).status, 403);
    assert.equal((await req('GET', '/products/mine', undefined, customerToken)).status, 403);
    assert.equal((await req('GET', '/cart', undefined, shopkeeper1Token)).status, 403);
  });

  it('handles shop approvals and hides pending shops from public', async () => {
    const before = await req('GET', '/shops/public');
    assert.equal(before.data.shops.length, 0);

    await req('PATCH', `/admin/shops/${shop1Id}/approval`, { approvalStatus: 'APPROVED' }, adminToken);
    await req('PATCH', `/admin/shops/${shop2Id}/approval`, { approvalStatus: 'APPROVED' }, adminToken);

    const after = await req('GET', '/shops/public');
    assert.equal(after.data.shops.length, 2);
  });

  it('supports products, cross-store normalized price comparison, and ownership checks', async () => {
    const cat = await req('POST', '/admin/categories', { name: 'Fresh Vegetables' }, adminToken);
    assert.equal(cat.status, 201);
    categoryId = cat.data.category._id;

    // Shop 1 sells Fresh Potatoes ₹25 per 500g (= ₹50/kg)
    const p1 = await req(
      'POST',
      '/products/mine',
      {
        name: 'Fresh Potatoes',
        categoryId,
        brand: 'FarmDirect',
        price: 25,
        unit: 'g',
        unitSize: 500,
        stock: 5000,
        lowStockThreshold: 500,
        isWeighable: true,
      },
      shopkeeper1Token
    );
    assert.equal(p1.status, 201);
    product1Id = p1.data.product._id;

    // Shop 2 sells Fresh Potatoes ₹44 per 1kg (= ₹44/kg — cheaper!)
    const p2 = await req(
      'POST',
      '/products/mine',
      {
        name: 'Fresh Potatoes',
        categoryId,
        brand: 'LocalFresh',
        price: 44,
        unit: 'kg',
        unitSize: 1,
        stock: 20,
        lowStockThreshold: 5,
        isWeighable: true,
      },
      shopkeeper2Token
    );
    assert.equal(p2.status, 201);
    product2Id = p2.data.product._id;

    // Shopkeeper 2 CANNOT edit Shop 1's product
    const forbiddenEdit = await req('PUT', `/products/mine/${product1Id}`, { price: 1 }, shopkeeper2Token);
    assert.equal(forbiddenEdit.status, 403);

    // Cross-store comparison ranks ₹44/kg before ₹50/kg
    const cmp = await req('GET', '/products/compare?q=potatoes');
    assert.equal(cmp.status, 200);
    assert.equal(cmp.data.comparisons.length, 1);
    assert.equal(cmp.data.comparisons[0].offers[0].normalizedPrice.pricePerBaseUnit, 44);
    assert.equal(cmp.data.comparisons[0].offers[1].normalizedPrice.pricePerBaseUnit, 50);
  });

  it('enforces single-store cart, actual-weight revised billing, approval guard, and stock reconciliation', async () => {
    // Customer adds 500g potatoes from Shop 1 (₹25)
    const add1 = await req('POST', '/cart/items', { productId: product1Id, requestedQuantity: 500 }, customerToken);
    assert.equal(add1.status, 200);

    // Adding from Shop 2 without replaceShop is rejected
    const conflict = await req('POST', '/cart/items', { productId: product2Id, requestedQuantity: 1 }, customerToken);
    assert.equal(conflict.status, 409);
    assert.equal(conflict.data.code, 'DIFFERENT_SHOP_CART');

    // Place COD order from Shop 1 (subtotal ₹25 + delivery ₹20 = ₹45)
    const orderRes = await req(
      'POST',
      '/orders',
      {
        deliveryAddress: { label: 'Home', line1: '42 MG Road', area: 'Indiranagar', city: 'Bengaluru', pincode: '560038' },
        paymentMethod: 'COD',
      },
      customerToken
    );
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.data.order.estimatedTotal, 45);
    placedOrderId = orderRes.data.order._id;

    // Verify stock atomically decreased: 5000g - 500g = 4500g
    const prodAfterOrder = await Product.findById(product1Id);
    assert.equal(prodAfterOrder.stock, 4500);

    // Shopkeeper 1 accepts order -> prepares -> weighs actual 620g (= ₹31 + ₹20 = ₹51)
    assert.equal((await req('PATCH', `/orders/${placedOrderId}/status`, { status: 'ACCEPTED' }, shopkeeper1Token)).status, 200);
    assert.equal((await req('PATCH', `/orders/${placedOrderId}/status`, { status: 'PREPARING' }, shopkeeper1Token)).status, 200);

    const revise = await req(
      'POST',
      `/orders/${placedOrderId}/revise-bill`,
      { items: [{ productId: product1Id, actualQuantity: 620 }], note: 'Actual bag weighed 620g' },
      shopkeeper1Token
    );
    assert.equal(revise.status, 200);
    assert.equal(revise.data.order.orderStatus, 'BILL_APPROVAL');
    assert.equal(revise.data.order.billApprovalStatus, 'PENDING');
    assert.equal(revise.data.order.finalTotal, 51);

    // GUARD: Cannot move to OUT_FOR_DELIVERY or DELIVERED before customer approves revised bill
    const blockedDispatch = await req('PATCH', `/orders/${placedOrderId}/status`, { status: 'OUT_FOR_DELIVERY' }, shopkeeper1Token);
    assert.equal(blockedDispatch.status, 400);

    // Customer approves revised bill -> stock reconciles extra 120g (4500 - 120 = 4380g)
    const approve = await req('POST', `/orders/${placedOrderId}/bill-decision`, { decision: 'APPROVE' }, customerToken);
    assert.equal(approve.status, 200);
    assert.equal(approve.data.order.orderStatus, 'CONFIRMED');
    const prodAfterApprove = await Product.findById(product1Id);
    assert.equal(prodAfterApprove.stock, 4380);

    // Now Shopkeeper can deliver and COD marks PAID
    assert.equal((await req('PATCH', `/orders/${placedOrderId}/status`, { status: 'OUT_FOR_DELIVERY' }, shopkeeper1Token)).status, 200);
    const delivered = await req('PATCH', `/orders/${placedOrderId}/status`, { status: 'DELIVERED' }, shopkeeper1Token);
    assert.equal(delivered.status, 200);
    assert.equal(delivered.data.order.paymentStatus, 'PAID');
  });

  it('gracefully falls back when Python AI microservice is unavailable', async () => {
    const recRes = await req('GET', '/ai/recommendations?limit=4');
    assert.equal(recRes.status, 200);
    assert.equal(recRes.data.source, 'fallback');

    const budgetRes = await req('POST', '/ai/budget-assistant', { budget: 100 });
    assert.equal(budgetRes.status, 200);
    assert.equal(budgetRes.data.source, 'fallback');
    assert.ok(budgetRes.data.estimated_total <= 100);
  });
});
