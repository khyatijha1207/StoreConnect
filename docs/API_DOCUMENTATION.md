# StoreConnect — REST API Documentation

Base URL: `http://localhost:5000/api`  
Authentication: `Authorization: Bearer <JWT>`

> **Note:** There is intentionally **no** `POST /api/auth/register` endpoint. Accounts are created exclusively by `SUPER_ADMIN`.

## Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/auth/login` | Public | Authenticate any role; returns JWT + `mustChangePassword` flag |
| `POST` | `/auth/forgot-password` | Public | Queue password reset request for Super Admin review |
| `GET` | `/auth/me` | Auth (even if temp pwd) | Return current user & shop |
| `POST` | `/auth/change-password` | Auth (even if temp pwd) | Replace temporary/current password & unlock account |
| `PUT` | `/auth/profile` | Auth (verified pwd) | Update name, phone, addresses, preferred location |
| `POST` | `/auth/logout` | Auth | Audit-logged logout |

## Super Admin (`/api/admin`) — `SUPER_ADMIN` only
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/admin/stats` | Platform KPIs, 7-day trend, orders by status, recent logs |
| `GET` | `/admin/users` | Paginated user list (filters: `role`, `isActive`, `search`) |
| `POST` | `/admin/users` | Create Customer/Shopkeeper & return one-time temp password |
| `PATCH` | `/admin/users/:id/status` | Activate/deactivate user account |
| `POST` | `/admin/users/:id/reset-password` | Issue new one-time temporary password |
| `GET` | `/admin/shops` | List all shops (`PENDING`, `APPROVED`, `REJECTED`) |
| `PATCH` | `/admin/shops/:id/approval` | Approve/reject shop with optional reason |
| `POST/PUT/DELETE` | `/admin/categories[/:id]` | Manage grocery categories |
| `GET` | `/admin/orders` | Monitor all platform orders |
| `GET/PATCH` | `/admin/complaints[/:id]` | Review & resolve complaints / password reset requests |
| `GET` | `/admin/audit-logs` | Paginated administrative & security activity logs |

## Shops & Discovery (`/api/shops`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/shops/categories` | Public | Active grocery categories |
| `GET` | `/shops/public` | Public | Approved shops (`search`, `lat`, `lng`, `maxKm`) |
| `GET` | `/shops/public/:id` | Public | Store detail, available products & reviews |
| `GET/PUT` | `/shops/me` | `SHOPKEEPER` | View/create/update own shop profile |
| `GET` | `/shops/me/dashboard` | `SHOPKEEPER` | Sales chart, low-stock alerts, best sellers, AI forecast |

## Products & Price Comparison (`/api/products`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/products` | Public | Browse/search/filter/sort products across approved shops |
| `GET` | `/products/compare` | Public | Smart cross-store normalized price comparison |
| `GET` | `/products/compare-cart` | `CUSTOMER` | Compare estimated cost of customer's cart per store |
| `GET` | `/products/:id` | Public | Product detail + store offers + AI alternatives |
| `GET/POST` | `/products/mine` | `SHOPKEEPER` | List/create own shop products |
| `PUT/DELETE` | `/products/mine/:id` | `SHOPKEEPER` | Update/delete own shop product (ownership checked) |
| `POST` | `/products/upload` | `SHOPKEEPER` / `SUPER_ADMIN` | Upload product image (Multer, max 3 MB) |

## Cart & Orders (`/api/cart`, `/api/orders`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET/DELETE` | `/cart` | `CUSTOMER` | View or clear cart |
| `POST` | `/cart/items` | `CUSTOMER` | Add item (enforces single store; `replaceShop: true` to switch) |
| `PATCH/DELETE` | `/cart/items/:productId` | `CUSTOMER` | Update quantity or remove item |
| `GET` | `/orders/payment-config` | Public | Returns COD status & Razorpay configuration readiness |
| `POST` | `/orders` | `CUSTOMER` | Place order with server-side prices & atomic stock reserve |
| `GET` | `/orders/my` | `CUSTOMER` | Customer order history |
| `POST` | `/orders/:id/bill-decision` | `CUSTOMER` | `APPROVE` or `REJECT` revised actual-weight bill |
| `POST` | `/orders/:id/cancel` | `CUSTOMER` | Cancel eligible order & restore stock |
| `GET` | `/orders/shop` | `SHOPKEEPER` | Incoming shop orders |
| `PATCH` | `/orders/:id/status` | `SHOPKEEPER` | Transition order status (state-machine validated) |
| `POST` | `/orders/:id/revise-bill` | `SHOPKEEPER` | Update actual weighed quantities & recalculate final bill |
| `GET` | `/orders/:id` | Scoped Owner/Admin | Detailed order record |

## Reviews, Notifications, Complaints & AI (`/api`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/ai/status` | Public | FastAPI microservice health check |
| `GET` | `/ai/recommendations` | Optional Auth | Personalized/popular grocery recommendations |
| `POST` | `/ai/budget-assistant` | Optional Auth | Generate grocery list guaranteed `<= budget` |
| `POST` | `/reviews` | `CUSTOMER` | Review delivered order |
| `GET` | `/notifications` | Auth | List user notifications + unread count |
| `PATCH` | `/notifications/read-all` | Auth | Mark all notifications read |
| `POST/GET` | `/complaints`, `/complaints/my` | Auth | Submit and view complaints |
