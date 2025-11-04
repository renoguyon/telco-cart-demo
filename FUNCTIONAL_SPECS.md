# Functional specs

## Project Summary

This project is a demo cart API for a telecom company built with Node.js, Express, and TypeScript. The API simulates a Salesforce Industries (Communications Cloud) backend for managing customer shopping carts.

The system handles four core requirements:
1. service eligibility validation based on geographic postal codes
2. dynamic product catalog filtering for internet and mobile plans
3. cart composition rules enforcing business constraints (one internet plan max, one mobile plan max, multiple lines support)
4. pricing engine with promotional discounts and bundle credits (e.g., $25/month credit for Internet + Mobile combo).

This API does not pretend to be production demo but to be a realistic prototype that should be further developed.

## Functional Requirements

In this prototype, we will not cover all use cases that can be met by a telecom business, we will simplify and handle the following requirements.

### 1. Service Eligibility Validation

The system must validate service availability based on the customer's postal code before displaying products. Each postal code maps to available network infrastructure:

- **Fiber**: High-speed fiber optic internet
- **DSL**: Digital Subscriber Line internet
- **5G**: Mobile 5G network coverage

Postal code validation occurs before cart initialization and filters the product catalog accordingly. Users cannot add products requiring unavailable infrastructure to their cart.

### 2. Dynamic Product Catalog

The catalog contains two product families: **Internet** and **Mobile**. Each product includes:

**Internet Plans:**
- Download/upload speeds (Mbps)
- Data allowance (unlimited or capped)
- Technology requirement (fiber/DSL)
- Monthly recurring price
- Installation fee

**Mobile Plans:**
- Data allowance (GB)
- Network type (4G/5G)
- Monthly recurring price per line
- Activation fee

Products are filtered based on postal code eligibility and displayed with all pricing details.

### 3. Cart Composition Rules

The cart enforces strict business constraints:

**Product Limits:**
- Maximum 1 Internet plan per cart
- Maximum 1 Mobile plan per cart
- Attempting to add a second plan from the same family replaces the existing one

**Mobile Lines:**
- Mobile plans support multiple lines (1-10)
- Each line represents a separate device/phone number
- Line quantity can be adjusted after adding to cart
- Pricing may vary based on number of lines

**Allowed Combinations:**
- Internet only
- Mobile only
- Internet + Mobile (qualifies for bundle discount)

### 4. Pricing Engine

The pricing engine calculates cart totals with automatic promotion application:

**Price Components:**
- Monthly recurring charges (per product/line)
- One-time fees (installation, activation)
- Applicable taxes

**Discount Logic:**
- **Bundle Credit**: Automatic $25/month discount when cart contains both Internet and Mobile plans
- Discounts are rule-based and validate required product combinations
- Multiple discount types supported: fixed amount, percentage, or credit

**Cart Summary Output:**
- Subtotal (before discounts)
- Total discounts applied
- Monthly recurring total
- One-time charges total
- Grand total (first month)

All pricing calculations occur server-side and cannot be manipulated by the client.

## Use Cases & Test Scenarios

### UC-1: Check Service Eligibility
**Actor:** Guest user  
**Precondition:** None  
**Flow:**
1. User provides postal code (e.g., "H3B2G7")
2. System validates postal code format
3. System returns available services for that location

**Expected Results:**
- Valid postal code: Returns eligibility object with boolean flags for each service type
- Invalid format: Returns 400 error with validation message
- Unknown postal code: Returns eligibility with all services set to false

**Example Response:**
```json
{
  "postalCode": "H3B2G7",
  "eligibility": {
    "fiber": true,
    "dsl": false,
    "5g": true
  }
}
```

---

### UC-2: Browse Filtered Product Catalog
**Actor:** User with validated postal code  
**Precondition:** Eligibility check completed  
**Flow:**
1. User requests product catalog
2. System filters products based on postal code eligibility
3. System returns only products matching available infrastructure

**Expected Results:**
- Returns products requiring fiber/cable (excluded: DSL products)
- Each product includes complete pricing details
- Products grouped by family (Internet, Mobile)
- No eligibility check performed: Returns 4xx error "Precondition Required: Postal code eligibility must be checked first"

---

### UC-3: Initialize Empty Cart
**Actor:** User  
**Precondition:** Postal code validated  
**Flow:**
1. User requests cart initialization
2. System creates new cart session with postal code context
3. System returns empty cart with unique cartId

**Expected Results:**
- Cart created with unique identifier
- Postal code stored in cart context
- Empty line items array
- Initial totals set to zero

---

### UC-4: Add Internet Plan to Cart
**Actor:** User with empty cart  
**Precondition:** Cart initialized, postal code eligible for selected plan  
**Flow:**
1. User adds Internet plan to cart
2. System validates product eligibility
3. System adds line item to cart
4. System recalculates pricing

**Expected Results:**
- Line item created with quantity 1
- Monthly recurring and one-time charges calculated
- Cart totals updated

---

### UC-5: Attempt to Add Second Internet Plan (Replacement)
**Actor:** User with Internet plan in cart  
**Precondition:** Cart contains 1 Internet plan  
**Flow:**
1. User attempts to add different Internet plan
2. System detects existing Internet plan
3. System replaces existing plan with new selection
4. System recalculates pricing

**Expected Results:**
- Previous Internet line item removed
- New Internet line item added
- Only 1 Internet plan remains in cart
- Totals recalculated

---

### UC-6: Add Mobile Plan with Multiple Lines
**Actor:** User  
**Precondition:** Cart initialized  
**Flow:**
1. User adds Mobile plan with 3 lines
2. System validates product and quantity
3. System creates line item with quantity 3
4. System calculates pricing based on line count

**Expected Results:**
- Single line item created for Mobile plan
- Quantity set to 3
- Monthly charge calculated: price_per_line × 3
- One-time activation fee may apply per line

---

### UC-7: Update Mobile Line Quantity
**Actor:** User with Mobile plan in cart  
**Precondition:** Cart contains Mobile plan with 2 lines  
**Flow:**
1. User updates quantity to 4 lines
2. System validates new quantity (1-10 range)
3. System updates line item quantity
4. System recalculates pricing

**Expected Results:**
- Line item quantity updated to 4
- Monthly recurring charge adjusted
- Cart totals recalculated

---

### UC-8: Create Bundle (Internet + Mobile) with Automatic Discount
**Actor:** User  
**Precondition:** Cart initialized  
**Flow:**
1. User adds Internet plan
2. User adds Mobile plan (2 lines)
3. System detects bundle combination
4. System automatically applies $25 bundle credit
5. System recalculates totals

**Expected Results:**
- Cart contains 1 Internet + 1 Mobile plan
- Bundle discount appears in applied discounts array
- Monthly recurring total reduced by $25
- Discount shown separately in cart summary

---

### UC-9: Remove Product and Lose Bundle Discount
**Actor:** User with bundle in cart  
**Precondition:** Cart contains Internet + Mobile with bundle discount  
**Flow:**
1. User removes Internet plan
2. System detects bundle no longer valid
3. System removes bundle discount
4. System recalculates pricing

**Expected Results:**
- Internet line item removed
- Bundle discount removed from applied discounts
- Monthly total reflects only Mobile plan pricing
- No $25 credit applied

---

### UC-10: Attempt to Add Ineligible Product
**Actor:** User with postal code ineligible for fiber  
**Precondition:** Postal code eligibility: fiber=false  
**Flow:**
1. User attempts to add fiber-only Internet plan
2. System validates product against postal code eligibility
3. System rejects addition

**Expected Results:**
- Returns 400 error
- Error message: "Product requires fiber service which is not available in your area"
- Cart unchanged

---

### UC-11: Get Cart Summary with Breakdown
**Actor:** User with products in cart  
**Precondition:** Cart contains Internet + Mobile bundle  
**Flow:**
1. User requests cart summary
2. System calculates all pricing components
3. System returns detailed breakdown

**Expected Results:**
```json
{
  "cartId": "CART-123456",
  "subtotal": 125.00,
  "discounts": [
    {
      "name": "Bundle Credit",
      "amount": -25.00
    }
  ],
  "monthlyRecurring": 100.00,
  "oneTimeCharges": 75.00,
  "firstMonthTotal": 175.00
}
```

---

### UC-12: Clear Cart
**Actor:** User with items in cart  
**Precondition:** Cart contains products  
**Flow:**
1. User requests cart clear
2. System removes all line items
3. System removes all discounts
4. System resets totals

**Expected Results:**
- All line items removed
- Applied discounts cleared
- Postal code context preserved
- Totals reset to zero 
