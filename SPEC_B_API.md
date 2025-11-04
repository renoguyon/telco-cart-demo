# API Specifications

## Overview

This document describes the REST API endpoints exposed by the Telecom Cart Demo API. The API follows RESTful principles and uses JSON for request/response payloads.

**Base URL:** `/api/v1`

## Routing framework

The API uses Express as routing framework, augmented by Dotpress, which is a home-made wrapper around express that handles route typing, base schema validation with Zod and normalise error handling.
Please read the documentation here and parse the .d.ts at the root of the node_modules/dotpress package: https://github.com/renoguyon/dotpress

## Session Management

### Session Model
```typescript
interface Session {
  id: string;              // UUID
  createdAt: string;       // ISO timestamp
  expiresAt: string;       // ISO timestamp (30 min from last activity)
  lastActivityAt: string;  // ISO timestamp
}
```

**Session Flow:**
1. Client calls `POST /sessions` to create session
2. Server returns `sessionId` in response body
3. Client includes `sessionId` in `x-session-id` header for subsequent requests
4. Session expires after 30 minutes of inactivity
5. Cart operations auto-extend session expiration

---

## Middleware

### Session Middleware

**Applied to:** All routes except `POST /sessions`

**Behavior:**
- Extract `x-session-id` header
- Validate session exists and not expired
- Attach `sessionId` to `req.session`
- Update `lastActivityAt`

**Errors:**
- `401` - `MISSING_SESSION` if header missing
- `401` - `SESSION_EXPIRED` if session expired

### Error Handler Middleware

**Error Response Format:**
```typescript
interface ErrorResponse {
  error: string;        // Error code
  message: string;      // Human-readable message
  details?: unknown;    // Optional context
}
```

**HTTP Status Mappings:**
- `ValidationError` → `400`
- `NotFoundError` → `404`
- `ConflictError` → `409`
- Default → `500`

---

## Endpoints

### 1. Create Session
```
POST /api/v1/sessions
```

**Request:**
```typescript
// No body, no session header required
```

**Response:** `201 Created`
```typescript
type CreateSessionResponse = {
  session: Session;
};
```

---

### 2. Check Eligibility
```
POST /api/v1/eligibility/check
```

**Request:**
```typescript
type CheckEligibilityRequest = {
  postalCode: string;
};
```

**Response:** `200 OK`
```typescript
type CheckEligibilityResponse = EligibilityResult;
```

**Errors:**
- `400` - `INVALID_POSTAL_CODE` if format invalid

---

### 3. Get Product Catalog
```
GET /api/v1/catalog/products?family={Internet|Mobile}
```

**Request:**
```typescript
// Query params
type GetCatalogQuery = {
  family?: ProductFamily;  // Optional filter
};
```

**Response:** `200 OK`
```typescript
type GetCatalogResponse = {
  products: CatalogProduct[];
  totalCount: number;
};
```

**Errors:**
- `428` - `ELIGIBILITY_REQUIRED` if eligibility not checked

---

### 4. Get Product Details
```
GET /api/v1/catalog/products/:productId
```

**Response:** `200 OK`
```typescript
type GetProductResponse = {
  product: CatalogProduct;
};
```

**Errors:**
- `404` - `PRODUCT_NOT_FOUND`

---

### 5. Initialize Cart
```
POST /api/v1/cart/initialize
```

**Request:**
```typescript
type InitializeCartRequest = {
  postalCode: string;
};
```

**Response:** `201 Created` (new) or `200 OK` (existing)
```typescript
type InitializeCartResponse = {
  cart: Cart;
};
```

**Behavior:**
- Returns existing cart if one exists for session
- Creates new cart if none exists

**Errors:**
- `400` - `INVALID_POSTAL_CODE`
- `428` - `ELIGIBILITY_REQUIRED`

---

### 6. Get Cart
```
GET /api/v1/cart
```

**Response:** `200 OK`
```typescript
type GetCartResponse = {
  cart: Cart;
};
```

**Errors:**
- `404` - `CART_NOT_FOUND`

---

### 7. Add Product to Cart
```
POST /api/v1/cart/items
```

**Request:**
```typescript
type AddToCartRequest = {
  productId: string;
  quantity?: number;  // Default: 1
};
```

**Response:** `200 OK`
```typescript
type AddToCartResponse = {
  cart: Cart;
  replaced?: boolean;  // true if existing product family was replaced
};
```

**Behavior:**
- If product family exists in cart → replace existing line item
- If product family new → add new line item
- Auto-recalculate pricing
- Auto-extend cart expiration

**Errors:**
- `404` - `CART_NOT_FOUND`
- `404` - `PRODUCT_NOT_FOUND`
- `400` - `VALIDATION_ERROR` (with validation details)

---

### 8. Update Line Item Quantity
```
PUT /api/v1/cart/items/:lineItemId/quantity
```

**Request:**
```typescript
type UpdateLineItemRequest = {
  quantity: number;
};
```

**Response:** `200 OK`
```typescript
type UpdateLineItemResponse = {
  cart: Cart;
};
```

**Errors:**
- `404` - `CART_NOT_FOUND` or `LINE_ITEM_NOT_FOUND`
- `400` - `VALIDATION_ERROR`

---

### 9. Remove Line Item
```
DELETE /api/v1/cart/items/:lineItemId
```

**Response:** `200 OK`
```typescript
type RemoveLineItemResponse = {
  cart: Cart;
};
```

**Errors:**
- `404` - `CART_NOT_FOUND` or `LINE_ITEM_NOT_FOUND`

---

### 10. Get Cart Summary
```
GET /api/v1/cart/summary
```

**Response:** `200 OK`
```typescript
type GetCartSummaryResponse = {
  summary: CartSummary;
};
```

**Errors:**
- `404` - `CART_NOT_FOUND`

---

### 11. Validate Cart
```
POST /api/v1/cart/validate
```

**Response:** `200 OK`
```typescript
type ValidateCartResponse = {
  validation: ValidationResult;
};
```

**Errors:**
- `404` - `CART_NOT_FOUND`

---

### 12. Clear Cart
```
DELETE /api/v1/cart
```

**Response:** `200 OK`
```typescript
type ClearCartResponse = {
  cart: Cart;  // Empty cart with preserved context
};
```

**Errors:**
- `404` - `CART_NOT_FOUND`

