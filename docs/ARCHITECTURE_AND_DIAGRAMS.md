# StoreConnect — Architecture & Diagrams

## 1. System Architecture Diagram

```mermaid
flowchart TB
  subgraph Client["Frontend (React + Vite + Tailwind)"]
    UI["Marketplace, Cart & 3 Role Dashboards"]
    Map["Leaflet + OpenStreetMap"]
    Charts["Recharts Analytics"]
    WSClient["Socket.IO Client"]
  end

  subgraph Server["Primary Backend (Node.js + Express)"]
    API["REST API Layer (Zod + Helmet + Rate Limit)"]
    Auth["JWT + RBAC + Mandatory Password Gate"]
    OrdSvc["Order State Machine & Weight Billing"]
    AISvc["AI Bridge + Graceful Fallback"]
    WS["Socket.IO Real-Time Server"]
  end

  subgraph DB["Database"]
    Mongo[("MongoDB + Mongoose\n(10 Collections)")]
  end

  subgraph AI["Optional AI Microservice (Python FastAPI)"]
    Rec["TF-IDF Hybrid Recommender"]
    Alt["Alternative Matcher"]
    Bud["Budget Optimizer"]
    Fct["Linear Demand Forecast"]
  end

  UI --> API
  WSClient <--> WS
  API --> Auth --> OrdSvc
  API --> Mongo
  OrdSvc --> Mongo
  OrdSvc --> WS
  API --> AISvc
  AISvc -->|HTTP JSON / Timeout 3.5s| AI
  AI --> Rec & Alt & Bud & Fct
```

## 2. Use-Case Diagram

```mermaid
flowchart LR
  SA["Super Admin"]
  SK["Shopkeeper"]
  CU["Customer"]

  subgraph Platform["StoreConnect Marketplace"]
    UC1(["Bootstrap Super Admin (CLI)"])
    UC2(["Create Managed Users & Temp Pwd"])
    UC3(["Approve / Reject Kirana Shops"])
    UC4(["Manage Categories & Audit Logs"])
    UC5(["Review Complaints & Reset Requests"])
    UC6(["Manage Shop Profile & Products"])
    UC7(["Weigh Items & Revise Final Bill"])
    UC8(["Manage Order Status & Low-Stock Alerts"])
    UC9(["Browse Stores & Compare Prices"])
    UC10(["Use AI Budget Planner & Recs"])
    UC11(["Place Order & Approve Revised Bill"])
    UC12(["Review Store & Track Delivery"])
  end

  SA --> UC1 & UC2 & UC3 & UC4 & UC5
  SK --> UC6 & UC7 & UC8
  CU --> UC9 & UC10 & UC11 & UC12
```

## 3. Data Flow Diagram (Level 1 — Order & Weight Billing)

```mermaid
flowchart LR
  C["Customer"] -->|1. Search & Compare| P["Product Catalog"]
  C -->|2. Add Items (Single Store)| Cart["Cart Service"]
  C -->|3. Checkout (COD)| Ord["Order Engine"]
  Ord -->|4. Atomic Stock Decrement| Inv[("Products Collection")]
  Ord -->|5. Real-time order:new| S["Shopkeeper"]
  S -->|6. Weigh & Revise Qty| Bill["Server Bill Recalculator"]
  Bill -->|7. BILL_APPROVAL + Socket.IO| C
  C -->|8a. APPROVE| Reconcile["Stock Delta Reconcile → CONFIRMED"]
  C -->|8b. REJECT| Restore["Restore Stock → CANCELLED"]
  Reconcile -->|9. OUT_FOR_DELIVERY → DELIVERED| Done["Completed + COD PAID"]
```

## 4. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
  USER ||--o| SHOP : owns
  USER ||--o| CART : has
  USER ||--o{ ORDER : places
  USER ||--o{ REVIEW : writes
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ COMPLAINT : submits
  USER ||--o{ AUDIT_LOG : triggers

  SHOP ||--o{ PRODUCT : lists
  SHOP ||--o{ ORDER : fulfills
  SHOP ||--o{ REVIEW : receives

  CATEGORY ||--o{ PRODUCT : categorizes
  ORDER ||--o| REVIEW : rated_by

  USER {
    ObjectId _id PK
    string name
    string email UK
    string passwordHash
    string role
    boolean isActive
    boolean mustChangePassword
  }
  SHOP {
    ObjectId _id PK
    ObjectId ownerId FK
    string shopName
    string approvalStatus
    GeoJSON location
    boolean isOpen
  }
  PRODUCT {
    ObjectId _id PK
    ObjectId shopId FK
    ObjectId categoryId FK
    string catalogKey
    number price
    string unit
    number unitSize
    number stock
    boolean isWeighable
  }
  ORDER {
    ObjectId _id PK
    string orderNumber UK
    ObjectId customerId FK
    ObjectId shopId FK
    number estimatedTotal
    number finalTotal
    string orderStatus
    string billApprovalStatus
  }
```

## 5. Authentication & Mandatory Password Change Flow

```mermaid
sequenceDiagram
  actor Admin as Super Admin
  actor User as New Customer/Shopkeeper
  participant API as Node.js Backend
  participant DB as MongoDB

  Admin->>API: POST /api/admin/users
  API->>API: CSPRNG temp password + bcrypt hash
  API->>DB: Save User (mustChangePassword=true)
  API-->>Admin: Return temporaryPassword (ONCE ONLY)

  User->>API: POST /api/auth/login (temp pwd)
  API->>DB: Verify bcrypt hash & isActive
  API-->>User: JWT + mustChangePassword=true

  User->>API: GET /api/cart (with temp JWT)
  API-->>User: 403 PASSWORD_CHANGE_REQUIRED

  User->>API: POST /api/auth/change-password
  API->>API: Validate strength & != old password
  API->>DB: Save new hash, mustChangePassword=false
  API-->>User: Fresh JWT → Unlock role dashboard
```
