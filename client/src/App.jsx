import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ProtectedRoute } from './routes/ProtectedRoute';

import { HomePage } from './pages/HomePage';
import { BrowsePage } from './pages/BrowsePage';
import { StoresPage } from './pages/StoresPage';
import { StoreDetailPage } from './pages/StoreDetailPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ComparePage } from './pages/ComparePage';
import { BudgetPlannerPage } from './pages/BudgetPlannerPage';
import { NotFoundPage } from './pages/NotFoundPage';

import { LoginPage } from './pages/auth/LoginPage';
import { ChangePasswordPage } from './pages/auth/ChangePasswordPage';

import { CartPage } from './pages/customer/CartPage';
import { CustomerDashboard } from './pages/customer/CustomerDashboard';
import { CustomerOrdersPage } from './pages/customer/CustomerOrdersPage';

import { ShopkeeperDashboard } from './pages/shopkeeper/ShopkeeperDashboard';
import { ShopkeeperProductsPage } from './pages/shopkeeper/ShopkeeperProductsPage';
import { ShopkeeperOrdersPage } from './pages/shopkeeper/ShopkeeperOrdersPage';
import { ShopkeeperProfilePage } from './pages/shopkeeper/ShopkeeperProfilePage';

import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminShopsPage } from './pages/admin/AdminShopsPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminComplaintsPage } from './pages/admin/AdminComplaintsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3500,
              style: {
                borderRadius: '14px',
                background: '#0F4023',
                color: '#fff',
                fontSize: '13px',
                fontWeight: 600,
              },
            }}
          />
          <Routes>
            {/* Public Marketplace */}
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<BrowsePage />} />
            <Route path="/stores" element={<StoresPage />} />
            <Route path="/shops/:id" element={<StoreDetailPage />} />
            <Route path="/products/:id" element={<ProductDetailPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/budget-ai" element={<BudgetPlannerPage />} />

            {/* Auth — strictly NO public registration route */}
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/change-password"
              element={
                <ProtectedRoute allowMustChangePassword>
                  <ChangePasswordPage />
                </ProtectedRoute>
              }
            />

            {/* Customer */}
            <Route
              path="/cart"
              element={
                <ProtectedRoute roles={['CUSTOMER']}>
                  <CartPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer"
              element={
                <ProtectedRoute roles={['CUSTOMER']}>
                  <CustomerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/orders"
              element={
                <ProtectedRoute roles={['CUSTOMER']}>
                  <CustomerOrdersPage />
                </ProtectedRoute>
              }
            />

            {/* Shopkeeper */}
            <Route
              path="/shopkeeper"
              element={
                <ProtectedRoute roles={['SHOPKEEPER']}>
                  <ShopkeeperDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/shopkeeper/products"
              element={
                <ProtectedRoute roles={['SHOPKEEPER']}>
                  <ShopkeeperProductsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/shopkeeper/orders"
              element={
                <ProtectedRoute roles={['SHOPKEEPER']}>
                  <ShopkeeperOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/shopkeeper/profile"
              element={
                <ProtectedRoute roles={['SHOPKEEPER']}>
                  <ShopkeeperProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Super Admin */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/shops"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <AdminShopsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/categories"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <AdminCategoriesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/orders"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <AdminOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/complaints"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <AdminComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <AdminAuditLogsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}
