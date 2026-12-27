# StoreConnect

> **"Your Local Stores, Just One Click Away."**  
> *AI-Assisted Hyperlocal Grocery Marketplace with Smart Price Comparison and Inventory Management.*

StoreConnect is a production-structured **MERN Stack + optional Python FastAPI AI Microservice** web application built as an intermediate-level B.Tech CSE Major Project and portfolio-ready full-stack engineering showcase.

It digitally empowers neighborhood Kirana stores while delivering a clean, modern grocery marketplace experience with **enterprise-grade controlled account access** (no public self-signup), **smart cross-store price comparison**, **flexible actual-weight billing**, **real-time Socket.IO notifications**, and **explainable AI/ML recommendations & budget planning**.

---

## Key Features

### 1. Enterprise Controlled Authentication & RBAC
- **Strictly NO public registration / self-signup.**
- Exactly three roles: `SUPER_ADMIN`, `SHOPKEEPER`, `CUSTOMER`.
- **Secure CLI Super Admin Bootstrap** (`npm run setup:superadmin`): prompts securely with hidden password input, hashes with bcrypt (12 rounds), and blocks duplicate Super Admin creation.
- **One-Time Temporary Password Provisioning**: Super Admin creates Customer/Shopkeeper accounts; a CSPRNG temporary password is displayed **once** and never stored in plaintext or returned in GET APIs.
- **Mandatory First-Login Password Change**: Enforced on **both frontend and backend** — users with `mustChangePassword = true` receive `403 PASSWORD_CHANGE_REQUIRED` on every business API until they set a strong permanent password.
- **Password Reset Requests**: "Forgot Password" queues a request in the Super Admin ticket console so administrators issue a fresh one-time temp password safely.

### 2. Smart Cross-Store Price Comparison
- Groups matching products across approved local stores via normalized `catalogKey`.
- Computes normalized base-unit rates (`₹/kg`, `₹/L`, `₹/pcs`) so a **500 g** pack and a **1 kg** pack compare accurately apples-to-apples.
- Computes **estimated total cart cost across stores** so customers can pick the single best-value shop before checkout.

### 3. Flexible Quantity & Actual-Weight Billing
- Supports `kg`, `g`, `L`, `ml`, and `pcs`.
- Shopkeepers weigh fresh items and submit actual quantities (e.g. `500 g` requested → `620 g` weighed).
- Backend strictly recalculates final line totals from the **locked price snapshot**.
- If totals change, order transitions to `BILL_APPROVAL` and blocks dispatch/delivery until the customer explicitly **approves** or **rejects** the revised bill.
- Approving reconciles stock delta atomically; rejecting cancels the order and restores deducted stock safely.

### 4. Real-Time Order State Machine & Inventory
- Enforced server-side transitions: `PENDING → ACCEPTED → PREPARING → BILL_APPROVAL → CONFIRMED → OUT_FOR_DELIVERY → DELIVERED` (plus `REJECTED` and `CANCELLED`).
- Atomic stock decrement (`$gte` conditional update) prevents overselling.
- Low-stock thresholds trigger real-time Socket.IO alerts and persistent notifications.
- Cash on Delivery active; **Razorpay online payment** is configuration-ready via `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`.

### 5. Optional Python FastAPI AI Microservice
- **Recommendations** (`/ai/recommendations`): Hybrid TF-IDF cosine similarity + category affinity + log-scaled popularity.
- **Alternative Suggestions** (`/ai/alternatives`): Unavailable item matching using catalog key, category, brand, TF-IDF attributes, and price proximity.
- **Budget Shopping Assistant** (`/ai/budget-assistant`): Category-balanced value optimizer strictly guaranteeing `estimated_total <= budget`.
- **Demand Forecasting** (`/ai/demand-forecast`): Pandas + Scikit-learn Linear Regression trend estimator; honestly reports `insufficient_data` when fewer than 5 data points exist.
- **Resilient Graceful Fallback**: Node.js calls FastAPI with a short timeout and seamlessly serves deterministic local fallbacks if the Python service is offline.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, Axios, Recharts, Lucide React, Framer Motion, Leaflet + OpenStreetMap, Socket.IO Client |
| **Backend** | Node.js, Express.js, Mongoose, JWT, bcryptjs, Socket.IO, Multer, Zod, Helmet, express-rate-limit |
| **Database** | MongoDB (local or MongoDB Atlas) |
| **AI Microservice** | Python 3.11+, FastAPI, Uvicorn, Pandas, Scikit-learn, NumPy, Pydantic |

---

## Project Structure

```text
storeconnect/
├── client/                  # React + Vite + Tailwind frontend
│   ├── public/images/       # Generated cohesive studio grocery images
│   └── src/
│       ├── components/      # Logo, ProductCard, StoreMap, UIPrimitives
│       ├── context/         # AuthContext, CartContext
│       ├── layouts/         # PublicLayout, DashboardLayout
│       ├── pages/           # Public, Auth, Customer, Shopkeeper, Super Admin
│       ├── routes/          # ProtectedRoute (RBAC + mandatory password gate)
│       ├── services/        # Axios API & Socket.IO clients
│       └── utils/           # Formatting & status metadata
├── server/                  # Node.js + Express + Socket.IO backend
│   ├── config/              # env.js, db.js
│   ├── controllers/         # Auth, Admin, Shop, Product, Cart, Order, Misc
│   ├── middleware/          # Auth/RBAC, Zod validate, Multer upload
│   ├── models/              # 10 Mongoose schemas
│   ├── routes/              # REST API routers
│   ├── scripts/             # setupSuperAdmin.js, seedCatalog.js
│   ├── services/            # aiService.js, orderService.js, paymentService.js
│   ├── sockets/             # Socket.IO room auth & emitters
│   ├── tests/               # Node test-runner end-to-end integration tests
│   └── validators/          # Zod input schemas
├── ai-service/              # Optional Python FastAPI AI microservice
│   ├── app/                 # main.py, engine.py, schemas.py
│   ├── tests/               # Pytest unit/API tests
│   └── requirements.txt
├── docs/                    # Architecture diagrams, Schema, API & Dev docs
├── .env.example
├── .gitignore
└── package.json
```

---

## Installation & Quick Start

### Prerequisites
- **Node.js** 18+ (tested with v24.14.1)
- **MongoDB** 6+ / 8.0 running locally (or MongoDB Atlas URI)
- **Python** 3.10+ (optional, for the FastAPI AI microservice)

### 1. Install Dependencies
```bash
npm run install:all
# Optional AI service dependencies:
pip install -r ai-service/requirements.txt
```

### 2. Configure Environment Variables
Copy the example env files and fill in your values (never commit real secrets):
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
cp ai-service/.env.example ai-service/.env
```
Key variables in `server/.env`:
- `PORT=5000`
- `MONGO_URI=mongodb://127.0.0.1:27017/storeconnect`
- `JWT_SECRET=<strong-random-64-char-secret>`
- `CLIENT_ORIGIN=http://localhost:5173`
- `AI_SERVICE_URL=http://127.0.0.1:8000`
- `RAZORPAY_KEY_ID=` *(optional; leave blank for COD only)*
- `RAZORPAY_KEY_SECRET=` *(optional)*

### 3. Bootstrap the Initial Super Admin (Required Once)
```bash
npm run setup:superadmin
```
Follow the secure terminal prompts for name, email, and password (hidden input). Re-running this command is automatically blocked once a Super Admin exists.

### 4. Seed Core Grocery Categories (Optional, Safe — Zero Demo Passwords)
```bash
npm run seed:catalog
```

### 5. Run the Services

**Terminal 1 — Backend (Express + Socket.IO on `:5000`):**
```bash
npm run dev:server
```

**Terminal 2 — Frontend (Vite React on `:5173`):**
```bash
npm run dev:client
```

**Terminal 3 — Optional AI Microservice (FastAPI on `:8000`):**
```bash
cd ai-service
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

---

## Testing

```bash
# Run backend end-to-end integration tests (requires local MongoDB running)
npm run test:server

# Run Python FastAPI AI microservice tests
npm run test:ai

# Production build check for frontend
npm run build:client
```

---

## Documentation Index

- [Architecture & Mermaid Diagrams](docs/ARCHITECTURE_AND_DIAGRAMS.md) — System Architecture, Use-Case, DFD, ER, and Auth Sequence Diagrams
- [Database Schema Reference](docs/DATABASE_SCHEMA.md) — All 10 Mongoose models, indexes, and relationships
- [REST API Documentation](docs/API_DOCUMENTATION.md) — Complete endpoint specification
- [Development, Billing & Security Guide](docs/DEVELOPMENT_AND_SECURITY.md) — Security controls, flexible weight billing math, and AI algorithms

---

## Limitations & Future Scope
- **Online Payment**: Razorpay integration is configuration-ready and gracefully disabled until real credentials are supplied; Cash on Delivery is fully active.
- **Geolocation**: Uses OpenStreetMap/Leaflet with manual coordinates/area selection; live GPS delivery tracking and route optimization are great future enhancements.
- **Demand Forecasting**: Uses linear regression trend estimation and requires substantial historical order data before providing accurate forecasts.
- **Future Scope**: Multi-language support (Hindi/regional languages), WhatsApp order alerts, automated GST invoice PDF generation, and mobile apps (React Native).
