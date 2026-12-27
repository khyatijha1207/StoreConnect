# StoreConnect — Database Schema Reference

All collections are defined using **Mongoose** with strict validation, timestamps (`createdAt`, `updatedAt`), and performance indexes.

## 1. `users`
- `name`, `email` (unique, lowercase, indexed), `phone`
- `passwordHash` (`select: false`, stripped from JSON/Object output)
- `role`: `SUPER_ADMIN` | `SHOPKEEPER` | `CUSTOMER`
- `isActive`: boolean (indexed)
- `mustChangePassword`: boolean (enforces first-login password change)
- `createdBy`: ref `User`
- `lastLoginAt`, `addresses[]`, `preferredLocation`

## 2. `shops`
- `ownerId` (unique ref `User`)
- `shopName`, `slug`, `description`
- `address` (`line1`, `area`, `city`, `state`, `pincode`)
- `location`: GeoJSON `Point` (`[lng, lat]`, `2dsphere` index)
- `approvalStatus`: `PENDING` | `APPROVED` | `REJECTED` (indexed)
- `contactDetails`, `openingHours`, `deliveryRadiusKm`, `deliveryFee`, `minOrderAmount`, `avgDeliveryMins`
- `isOpen`, `ratingAverage`, `ratingCount`, `approvedBy`, `approvedAt`

## 3. `categories`
- `name` (unique), `slug` (unique, indexed), `description`, `image`, `icon`, `isActive`, `sortOrder`

## 4. `products`
- `shopId` (ref `Shop`, indexed), `categoryId` (ref `Category`, indexed)
- `name`, `catalogKey` (normalized key for cross-store matching, indexed), `brand`, `description`
- `price` (applies to `unitSize` units), `unit` (`kg`|`g`|`L`|`ml`|`pcs`), `unitSize`
- `stock`, `lowStockThreshold`, `image`, `tags[]`, `isAvailable`, `isWeighable`, `totalSold`
- Indexes: `{ shopId: 1, isAvailable: 1 }`, `{ catalogKey: 1, isAvailable: 1, price: 1 }`, text index on `name`/`brand`/`description`/`tags`.

## 5. `carts`
- `customerId` (unique ref `User`), `shopId` (single-store enforcement), `items[]` (`productId`, `requestedQuantity`, `unit`).

## 6. `orders`
- `orderNumber` (unique, e.g. `SC-20261221-A1B2C3`)
- `customerId`, `shopId`
- `items[]`: snapshots `nameSnapshot`, `brandSnapshot`, `unit`, `unitSize`, `unitPriceSnapshot`, `requestedQuantity`, `actualQuantity`, `estimatedLineTotal`, `finalLineTotal`, `stockUnitsDeducted`
- `subtotal`, `deliveryFee`, `estimatedTotal`, `finalTotal`
- `paymentMethod` (`COD`|`ONLINE`), `paymentStatus`, `paymentMeta`
- `orderStatus`: `PENDING` | `ACCEPTED` | `PREPARING` | `BILL_APPROVAL` | `CONFIRMED` | `OUT_FOR_DELIVERY` | `DELIVERED` | `REJECTED` | `CANCELLED`
- `billApprovalStatus`: `NOT_REQUIRED` | `PENDING` | `APPROVED` | `REJECTED`
- `stockDeducted`, `statusHistory[]`, `deliveredAt`

## 7. `reviews`
- `customerId`, `shopId`, `orderId` (unique — one review per delivered order), `rating` (1–5), `comment`

## 8. `notifications`
- `userId` (indexed), `title`, `message`, `type`, `isRead`, `metadata`

## 9. `complaints`
- `userId`, `requesterEmail`, `orderId`, `shopId`, `type` (`COMPLAINT` | `PASSWORD_RESET_REQUEST` | `OTHER`), `subject`, `description`, `status`, `adminNote`, `resolvedBy`, `resolvedAt`

## 10. `auditlogs`
- `actorId`, `actorEmail`, `actorRole`, `action`, `targetType`, `targetId`, `summary`, `metadata`, `ipAddress`
