# Project Architecture

## Folder and file structure

```text
src/
├── http/
│   ├── handlers/          # HTTP request handlers (controllers)
│   ├── middleware/        # Express middleware (auth, error handling, validation)
├── services/              # Business logic services
│   ├── eligibility/       # Eligibility domain
│   ├── catalog/           # Product catalog domain
│   ├── cart/              # Cart management domain
│   ├── pricing/           # Pricing & discounts domain
│   └── validation/        # Cart validation rules domain
├── store/                 # In-memory state management (mock persistence)
│   ├── CartStore.ts       # Active carts state
│   ├── ProductStore.ts    # Product catalog state
│   └── EligibilityStore.ts # Postal code eligibility mappings
├── types/                 # Shared TypeScript types & interfaces
│   ├── salesforce/        # Salesforce CMT data models
│   ├── domain/            # Domain models
│   └── api/               # API request/response DTOs
├── data/                  # Mock fixtures (initial data)
│   ├── products.json
│   ├── eligibility.json
│   └── discounts.json
├── utils/                 # Utility functions & helpers
├── config/                # Configuration files
└── server.ts              # Application entry point
```

## Services

### Eligibility Service

Types and data contracts for eligibility service:

```typescript
/**
 * Represents service availability for a geographic location
 * Maps to Salesforce ServiceAvailability object
 */
interface ServiceAvailability {
  postalCode: string;
  fiber: boolean;
  dsl: boolean;
  mobile5g: boolean;
}

/**
 * Eligibility check result
 */
interface EligibilityResult {
  postalCode: string;
  isValid: boolean;
  eligibility: ServiceAvailability;
}

/**
 * Types of services
 */
type InfrastructureType = 'fiber' | 'dsl' | 'mobile5g';

/**
 * EligibilityService
 * 
 * Manages service availability validation based on geographic location.
 * Simulates Salesforce Communications Cloud ServiceAvailability checks.
 */
interface EligibilityService {
  
  /**
   * Check service availability for a postal code
   * 
   * @param postalCode - Canadian postal code (format: A1A1A1 or A1A 1A1)
   * @returns Promise<EligibilityResult> with available services
   * @throws ValidationError if postal code format is invalid
   */
  checkEligibility: (postalCode: string) => Promise<EligibilityResult>;
  
  /**
   * Validate if a specific infrastructure type is available
   * 
   * @param postalCode - Postal code to check
   * @param infrastructure - Infrastructure type required
   * @returns Promise<boolean> true if infrastructure is available, false otherwise
   */
  isInfrastructureAvailable: (
    postalCode: string, 
    infrastructure: InfrastructureType
  ) => Promise<boolean>;
  
  /**
   * Validate postal code format
   * 
   * @param postalCode - Postal code string to validate
   * @returns boolean true if format is valid (Canadian format)
   */
  validatePostalCodeFormat: (postalCode: string) => boolean;
  
  /**
   * Get all available infrastructure types for a postal code
   * 
   * @param postalCode - Postal code to check
   * @returns Promise<InfrastructureType[]> Array of available infrastructure types
   */
  getAvailableInfrastructure: (postalCode: string) => Promise<InfrastructureType[]>;
}
```

### Catalog Service

```typescript
/**
 * Product family types in Salesforce Communications Cloud
 */
type ProductFamily = 'Internet' | 'Mobile';

/**
 * Represents a Salesforce Product2 object
 */
interface Product2 {
  Id: string;
  Name: string;
  ProductCode: string;
  Family: ProductFamily;
  Description?: string;
  IsActive: boolean;

  // Quantity constraints (maps to vlocity_cmt__MinQuantity__c and vlocity_cmt__MaxQuantity__c)
  vlocity_cmt__MinQuantity__c?: number;
  vlocity_cmt__MaxQuantity__c?: number;
  
  // Custom fields for telecom products
  vlocity_cmt__JSONAttribute__c?: string; // Serialized product attributes
}

/**
 * Product attributes for Internet plans
 */
interface InternetAttributes {
  downloadSpeedMbps: number;
  uploadSpeedMbps: number;
  dataAllowance: 'unlimited' | number; // GB or unlimited
  technology: InfrastructureType; // fiber, dsl
}

/**
 * Product attributes for Mobile plans
 */
interface MobileAttributes {
  dataAllowanceGB: number;
  voiceMinutes: 'unlimited' | number;
  smsIncluded: boolean;
  networkType: '4G' | '5G';
}

/**
 * Represents a Salesforce PricebookEntry
 */
interface PricebookEntry {
  Id: string;
  Product2Id: string;
  UnitPrice: number; // Monthly recurring price
  IsActive: boolean;
  
  // Custom pricing fields
  vlocity_cmt__RecurringCharge__c: number; // Monthly recurring
  vlocity_cmt__OneTimeCharge__c: number; // Installation/activation fee
}

/**
 * Enriched product with pricing for catalog display
 */
interface CatalogProduct {
  id: string;
  name: string;
  productCode: string;
  family: ProductFamily;
  description?: string;
  
  // Pricing
  monthlyPrice: number;
  oneTimeCharge: number;

  // Quantity constraints
  minQuantity: number;
  maxQuantity: number;
  
  // Attributes (family-specific)
  attributes: InternetAttributes | MobileAttributes;
  
  // Eligibility requirements
  requiredInfrastructure?: InfrastructureType;
}

/**
 * Catalog filtering options
 */
interface CatalogFilterOptions {
  postalCode?: string;
  family?: ProductFamily;
  eligibility?: ServiceAvailability;
}

// services/catalog/CatalogService.ts
/**
 * CatalogService
 * 
 * Manages product catalog operations with eligibility-based filtering.
 * Simulates Salesforce Communications Cloud Product2 and PricebookEntry queries.
 */
interface CatalogService {
  
  /**
   * Get all products filtered by eligibility and optional family
   * 
   * @param options - Filtering options (postal code, family, eligibility)
   * @returns Promise<CatalogProduct[]> Array of eligible products with pricing
   */
  getProducts: (options: CatalogFilterOptions) => Promise<CatalogProduct[]>;
  
  /**
   * Get a single product by ID with pricing
   * 
   * @param productId - Salesforce Product2 Id
   * @returns Promise<CatalogProduct | null> Product with pricing or null if not found
   */
  getProductById: (productId: string) => Promise<CatalogProduct | null>;
  
  /**
   * Get products by family (Internet or Mobile)
   * 
   * @param family - Product family
   * @param eligibility - Optional eligibility filter
   * @returns Promise<CatalogProduct[]> Products in the specified family
   */
  getProductsByFamily: (
    family: ProductFamily,
    eligibility?: ServiceAvailability
  ) => Promise<CatalogProduct[]>;
  
  /**
   * Check if a product is eligible for a postal code
   * 
   * @param productId - Product ID to check
   * @param postalCode - Postal code for eligibility check
   * @returns Promise<boolean> true if product is available in this area
   */
  isProductEligible: (
    productId: string,
    postalCode: string
  ) => Promise<boolean>;
  
  /**
   * Get product's required infrastructure type
   * 
   * @param productId - Product ID
   * @returns Promise<InfrastructureType | null> Required infrastructure or null for products without requirements
   */
  getProductInfrastructureRequirement: (
    productId: string
  ) => Promise<InfrastructureType | null>;
}
```

### Validation Service

```typescript
/**
 * Validation error details
 */
interface ValidationError {
  code: string;
  message: string;
  field?: string;
}

/**
 * Validation result
 */
interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
}

/**
 * Cart line item for validation
 */
interface CartLineItemForValidation {
  id: string;
  productId: string;
  productFamily: ProductFamily;
  quantity: number;
  requiredInfrastructure?: InfrastructureType;
}

/**
 * Cart context for validation
 */
interface CartValidationContext {
  cartId: string;
  postalCode: string;
  eligibility: ServiceAvailability;
  lineItems: CartLineItemForValidation[];
}

/**
 * Product addition validation input
 */
interface ProductAdditionValidation {
  productId: string;
  productFamily: ProductFamily;
  quantity: number;
  requiredInfrastructure?: InfrastructureType;
  currentCart: CartValidationContext;
}

/**
 * Quantity update validation input
 */
interface QuantityUpdateValidation {
  lineItemId: string;
  productId: string;
  currentQuantity: number;
  newQuantity: number;
  productFamily: ProductFamily;
}

/**
 * Product quantity constraints from catalog
 */
interface ProductQuantityConstraints {
  productId: string;
  minQuantity: number;
  maxQuantity: number;
}

/**
 * ValidationService
 * 
 * Enforces cart composition rules and business constraints.
 * Simulates Salesforce Communications Cloud ValidationRule and ProductEligibility checks.
 */
interface ValidationService {

  /**
   * Validate adding a product to cart
   * Checks:
   * - Maximum 1 product per family (Internet/Mobile)
   * - Product eligibility for postal code
   * - Valid quantity range based on product configuration
   *
   * @param validation - Product addition details
   * @returns Promise<ValidationResult> Validation result with any errors
   */
  validateProductAddition: (
    validation: ProductAdditionValidation
  ) => Promise<ValidationResult>;

  /**
   * Validate updating line item quantity
   * Retrieves quantity constraints from product configuration and validates against them
   *
   * @param validation - Quantity update details
   * @returns Promise<ValidationResult> Validation result with any errors
   */
  validateQuantityUpdate: (
    validation: QuantityUpdateValidation
  ) => Promise<ValidationResult>;

  /**
   * Validate complete cart state
   * Checks:
   * - All products eligible for postal code
   * - All composition rules respected (1 per family)
   * - All quantities valid per product constraints
   *
   * @param cart - Cart context to validate
   * @returns Promise<ValidationResult> Validation result with any errors
   */
  validateCart: (
    cart: CartValidationContext
  ) => Promise<ValidationResult>;

  /**
   * Check if adding a product would exceed family limit (1 per family)
   *
   * @param family - Product family (Internet or Mobile)
   * @param currentCart - Current cart state
   * @returns boolean true if limit would be exceeded
   */
  wouldExceedFamilyLimit: (
    family: ProductFamily,
    currentCart: CartValidationContext
  ) => boolean;

  /**
   * Get quantity constraints for a specific product
   * Retrieves dynamic min/max quantity rules from product configuration
   *
   * @param productId - Product ID
   * @returns Promise<ProductQuantityConstraints> Product quantity constraints
   */
  getProductQuantityConstraints: (
    productId: string
  ) => Promise<ProductQuantityConstraints>;

  /**
   * Validate a quantity against product-specific constraints
   * Pure validation function using provided constraints
   *
   * @param quantity - Requested quantity
   * @param constraints - Product quantity constraints
   * @returns ValidationResult Validation result with any errors
   */
  validateQuantityAgainstConstraints: (
    quantity: number,
    constraints: ProductQuantityConstraints
  ) => ValidationResult;

  /**
   * Check if product's infrastructure is available for postal code
   *
   * @param requiredInfrastructure - Infrastructure required by product
   * @param eligibility - Service availability for postal code
   * @returns boolean true if infrastructure is available
   */
  isInfrastructureAvailable: (
    requiredInfrastructure: InfrastructureType,
    eligibility: ServiceAvailability
  ) => boolean;
}
```

### Pricing Service

```typescript
/**
 * Discount types in Salesforce CPQ
 */
type DiscountType = 'Percentage' | 'Fixed' | 'Override';

/**
 * Discount application scope
 */
type DiscountScope = 'LineItem' | 'Cart' | 'Category';

/**
 * Represents a Salesforce vlocity_cmt__DiscountSchedule__c object
 */
interface DiscountSchedule {
  Id: string;
  Name: string;
  vlocity_cmt__DiscountType__c: DiscountType;
  vlocity_cmt__DiscountValue__c: number; // Percentage (0-100) or Fixed amount
  vlocity_cmt__ApplyTo__c: DiscountScope;
  IsActive: boolean;
  
  // Eligibility conditions
  vlocity_cmt__RequiredProductFamilies__c?: string[]; // e.g., ['Internet', 'Mobile']
  vlocity_cmt__MinimumQuantity__c?: number;
  vlocity_cmt__EffectiveStartDate__c?: string; // ISO date
  vlocity_cmt__EffectiveEndDate__c?: string; // ISO date
}

/**
 * Discount rule evaluation result
 */
interface DiscountEvaluation {
  discountId: string;
  name: string;
  type: DiscountType;
  value: number;
  appliedAmount: number; // Calculated discount amount
  scope: DiscountScope;
}

/**
 * Line item pricing breakdown
 */
interface LineItemPricing {
  lineItemId: string;
  productId: string;
  quantity: number;
  
  // Base pricing
  unitPriceMonthly: number;
  unitPriceOneTime: number;
  
  // Subtotals (before discounts)
  subtotalMonthly: number; // unitPriceMonthly * quantity
  subtotalOneTime: number; // unitPriceOneTime * quantity
  
  // Line-level discounts
  lineDiscounts: DiscountEvaluation[];
  totalLineDiscount: number;
  
  // Totals (after line discounts)
  totalMonthly: number;
  totalOneTime: number;
}

/**
 * Complete cart pricing breakdown
 */
interface CartPricing {
  cartId: string;
  
  // Line items pricing
  lineItems: LineItemPricing[];
  
  // Cart subtotals (sum of all line items before cart-level discounts)
  subtotalMonthly: number;
  subtotalOneTime: number;
  
  // Cart-level discounts (e.g., bundle credits)
  cartDiscounts: DiscountEvaluation[];
  totalCartDiscount: number;
  
  // Final totals
  totalMonthly: number; // Recurring monthly charge
  totalOneTime: number; // Installation/activation fees
  grandTotal: number; // First month total (totalMonthly + totalOneTime)
  
  // Calculation metadata
  calculatedAt: string; // ISO timestamp
}

/**
 * Pricing calculation request
 */
interface PricingCalculationRequest {
  cartId: string;
  postalCode: string;
  lineItems: CartLineItemForValidation[];
}

/**
 * Discount applicability check
 */
interface DiscountApplicabilityCheck {
  discountId: string;
  cartContext: {
    productFamilies: ProductFamily[];
    totalQuantity: number;
    lineItemCount: number;
  };
}

/**
 * PricingService
 * 
 * Manages cart pricing calculations with automatic discount application.
 * Simulates Salesforce Communications Cloud vlocity_cmt__PricingService__c
 * and vlocity_cmt__DiscountSchedule__c logic.
 * 
 * Pricing is calculated in layers:
 * 1. Base line item pricing (unit price × quantity)
 * 2. Line-level discounts
 * 3. Cart-level discounts (bundles, promotions)
 * 4. Final totals aggregation
 */
interface PricingService {
  
  /**
   * Calculate complete cart pricing with all discounts
   * Main entry point for pricing calculation
   * 
   * @param request - Pricing calculation request with cart context
   * @returns Promise<CartPricing> Complete pricing breakdown
   */
  calculateCartPricing: (
    request: PricingCalculationRequest
  ) => Promise<CartPricing>;
  
  /**
   * Calculate pricing for a single line item
   * 
   * @param productId - Product ID
   * @param quantity - Quantity
   * @returns Promise<LineItemPricing> Line item pricing breakdown
   */
  calculateLineItemPricing: (
    productId: string,
    quantity: number
  ) => Promise<LineItemPricing>;
  
  /**
   * Get all applicable discounts for a cart
   * Evaluates discount eligibility rules against cart state
   * 
   * @param request - Pricing calculation request
   * @returns Promise<DiscountSchedule[]> List of applicable discounts
   */
  getApplicableDiscounts: (
    request: PricingCalculationRequest
  ) => Promise<DiscountSchedule[]>;
  
  /**
   * Check if a specific discount is applicable to the cart
   * 
   * @param check - Discount applicability check parameters
   * @returns Promise<boolean> true if discount applies
   */
  isDiscountApplicable: (
    check: DiscountApplicabilityCheck
  ) => Promise<boolean>;
  
  /**
   * Apply a discount to calculate the discount amount
   * Pure calculation function
   * 
   * @param discount - Discount schedule to apply
   * @param baseAmount - Base amount to apply discount to
   * @param quantity - Optional quantity for per-unit discounts
   * @returns number Calculated discount amount (always positive)
   */
  applyDiscount: (
    discount: DiscountSchedule,
    baseAmount: number,
    quantity?: number
  ) => number;
  
  /**
   * Detect bundle combinations in cart
   * Checks if cart contains product combinations that qualify for bundle discounts
   * Example: Internet + Mobile = Bundle credit
   * 
   * @param lineItems - Cart line items
   * @returns Promise<DiscountSchedule[]> Applicable bundle discounts
   */
  detectBundleDiscounts: (
    lineItems: CartLineItemForValidation[]
  ) => Promise<DiscountSchedule[]>;
  
  /**
   * Calculate cart subtotals (before cart-level discounts)
   * 
   * @param lineItemsPricing - Array of line item pricing
   * @returns object Subtotals for monthly and one-time charges
   */
  calculateSubtotals: (
    lineItemsPricing: LineItemPricing[]
  ) => {
    subtotalMonthly: number;
    subtotalOneTime: number;
  };
  
  /**
   * Get base product pricing (before any discounts)
   * 
   * @param productId - Product ID
   * @returns Promise<object> Base unit prices
   */
  getProductBasePricing: (
    productId: string
  ) => Promise<{
    monthlyPrice: number;
    oneTimeCharge: number;
  }>;
}
```

### Cart Service

```typescript
/**
 * Cart state enum
 */
type CartState = 'draft' | 'active' | 'priced' | 'validated' | 'submitted';

/**
 * Cart line item
 */
interface CartLineItem {
  id: string;
  productId: string;
  productName: string;
  productCode: string;
  productFamily: ProductFamily;
  quantity: number;
  
  // Pricing
  unitPriceMonthly: number;
  unitPriceOneTime: number;
  totalMonthly: number;
  totalOneTime: number;
  
  // Metadata
  addedAt: string; // ISO timestamp
  requiredInfrastructure?: InfrastructureType;
}

/**
 * Complete cart object
 * Maps to Salesforce Order/Quote
 */
interface Cart {
  id: string;
  sessionId: string;
  state: CartState;
  
  // Context
  postalCode: string;
  eligibility: ServiceAvailability;
  
  // Line items
  lineItems: CartLineItem[];
  
  // Pricing
  pricing: CartPricing;
  
  // Metadata
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}

/**
 * Cart summary for display
 */
interface CartSummary {
  cartId: string;
  state: CartState;
  itemCount: number;
  
  // Quick pricing overview
  monthlyTotal: number;
  oneTimeTotal: number;
  discountTotal: number;
  grandTotal: number;
  
  // Applied discounts summary
  appliedDiscounts: Array<{
    name: string;
    amount: number;
  }>;
}

/**
 * Cart initialization request
 */
interface CartInitializationRequest {
  postalCode: string;
}

/**
 * Add product to cart request
 */
interface AddToCartRequest {
  cartId: string;
  productId: string;
  quantity?: number; // Default: 1
}

/**
 * Update line item quantity request
 */
interface UpdateLineItemRequest {
  cartId: string;
  lineItemId: string;
  newQuantity: number;
}

/**
 * Remove line item request
 */
interface RemoveLineItemRequest {
  cartId: string;
  lineItemId: string;
}

/**
 * CartService
 * 
 * Main orchestrator for cart operations and lifecycle management.
 * Simulates Salesforce Communications Cloud Order/Quote management APIs.
 * 
 * CartService coordinates between:
 * - EligibilityService (for postal code validation)
 * - CatalogService (for product data)
 * - ValidationService (for business rules)
 * - PricingService (for calculations)
 * 
 * All cart state is managed through CartStore (in-memory persistence).
 */
interface CartService {
  
  /**
   * Initialize a new cart with postal code context
   * 
   * Flow:
   * 1. Validate postal code format
   * 2. Check eligibility via EligibilityService
   * 3. Create empty cart with context
   * 4. Persist to CartStore
   * 
   * @param request - Cart initialization request with postal code
   * @returns Promise<Cart> Newly created cart
   * @throws ValidationError if postal code is invalid
   */
  initializeCart: (
    request: CartInitializationRequest & { sessionId: string }
  ) => Promise<Cart>;
  
  /**
   * Get cart by ID
   * 
   * @param cartId - Cart ID
   * @returns Promise<Cart | null> Cart if found, null otherwise, null if cart expired
   */
  getCart: (cartId: string) => Promise<Cart | null>;

  /**
   * Get or create cart for session
   * If active cart exists for session, return it
   * Otherwise, create new cart
   * 
   * @returns Promise<Cart> Found or created Cart
   */
  getOrCreateCartForSession: (
    sessionId: string,
    postalCode?: string
  ) => Promise<Cart>;

  /**
   * Extend cart expiration time
   * 
   * @returns Promise<Cart> Updated cart
   * @throws NotFoundError if cart or product not found
   */
  extendCartExpiration: (
    cartId: string,
    additionalMinutes?: number  // Default: 30
  ) => Promise<Cart>;

  /**
   * Clean up expired carts
   * Should be called periodically (cron job)
   */
  cleanupExpiredCarts: () => Promise<number>;
  
  /**
   * Add product to cart
   * 
   * Flow:
   * 1. Validate cart exists
   * 2. Get product details from CatalogService
   * 3. Check product eligibility for cart's postal code
   * 4. Validate addition via ValidationService (family limits, quantity)
   * 5. Check if product family already exists:
   *    - If exists: REPLACE existing line item
   *    - If not: ADD new line item
   * 6. Recalculate pricing via PricingService
   * 7. Update cart state to 'active'
   * 8. Persist to CartStore
   * 
   * @param request - Add to cart request
   * @returns Promise<Cart> Updated cart
   * @throws ValidationError if validation fails
   * @throws NotFoundError if cart or product not found
   */
  addToCart: (request: AddToCartRequest) => Promise<Cart>;
  
  /**
   * Update line item quantity
   * 
   * Flow:
   * 1. Validate cart and line item exist
   * 2. Validate new quantity via ValidationService
   * 3. Update line item quantity
   * 4. Recalculate pricing via PricingService
   * 5. Persist to CartStore
   * 
   * @param request - Update line item request
   * @returns Promise<Cart> Updated cart
   * @throws ValidationError if validation fails
   * @throws NotFoundError if cart or line item not found
   */
  updateLineItemQuantity: (
    request: UpdateLineItemRequest
  ) => Promise<Cart>;
  
  /**
   * Remove line item from cart
   * 
   * Flow:
   * 1. Validate cart and line item exist
   * 2. Remove line item
   * 3. Recalculate pricing via PricingService
   * 4. If cart becomes empty, set state to 'draft'
   * 5. Persist to CartStore
   * 
   * @param request - Remove line item request
   * @returns Promise<Cart> Updated cart
   * @throws NotFoundError if cart or line item not found
   */
  removeLineItem: (
    request: RemoveLineItemRequest
  ) => Promise<Cart>;
  
  /**
   * Recalculate cart pricing
   * 
   * Updates pricing for all line items and cart totals.
   * Called automatically after cart modifications.
   * Can also be called manually to refresh pricing.
   * 
   * @param cartId - Cart ID
   * @returns Promise<Cart> Cart with updated pricing
   * @throws NotFoundError if cart not found
   */
  recalculatePricing: (cartId: string) => Promise<Cart>;
  
  /**
   * Get cart summary
   * 
   * Lightweight version of cart for display purposes.
   * Does not include full line item details.
   * 
   * @param cartId - Cart ID
   * @returns Promise<CartSummary> Cart summary
   * @throws NotFoundError if cart not found
   */
  getCartSummary: (cartId: string) => Promise<CartSummary>;
  
  /**
   * Validate cart state
   * 
   * Runs complete validation via ValidationService.
   * Useful before checkout or order submission.
   * 
   * @param cartId - Cart ID
   * @returns Promise<ValidationResult> Validation result
   * @throws NotFoundError if cart not found
   */
  validateCart: (cartId: string) => Promise<ValidationResult>;
  
  /**
   * Clear all items from cart
   * 
   * Removes all line items but preserves cart context (postal code, eligibility).
   * Resets state to 'draft'.
   * 
   * @param cartId - Cart ID
   * @returns Promise<Cart> Empty cart
   * @throws NotFoundError if cart not found
   */
  clearCart: (cartId: string) => Promise<Cart>;
  
  /**
   * Check if cart has product from a specific family
   * 
   * Helper method for UI and validation logic.
   * 
   * @param cartId - Cart ID
   * @param family - Product family
   * @returns Promise<boolean> true if cart contains product from family
   */
  hasProductFamily: (
    cartId: string,
    family: ProductFamily
  ) => Promise<boolean>;
  
  /**
   * Get line item by product family
   * 
   * Since carts can only have 1 product per family, this returns
   * the single line item for a family if it exists.
   * 
   * @param cartId - Cart ID
   * @param family - Product family
   * @returns Promise<CartLineItem | null> Line item if found
   */
  getLineItemByFamily: (
    cartId: string,
    family: ProductFamily
  ) => Promise<CartLineItem | null>;
}
```

#### Dependency injection:

Cart Service depends on EligibilityService, CatalogService, ValidationService, PricingService and CartStore.

They will be injected in factory function `createCartService: (args: CreateCartServiceArgs): CartService`

#### Config for expiration handling

```typescript
export const CART_CONFIG = {
  // Cart expires after 30 minutes of inactivity
  EXPIRATION_TIME_MINUTES: 30,
  
  // Extend expiration on every cart update
  AUTO_EXTEND_ON_UPDATE: true,
  
  // Cleanup expired carts every X minutes
  CLEANUP_INTERVAL_MINUTES: 10,
};
```

### Cart Store (mocked)

```typescript
/**
 * CartStore
 * 
 * In-memory persistence layer for cart state.
 * Simulates Salesforce Order/Quote storage.
 * 
 * In a real implementation, this would be replaced by actual
 * Salesforce API calls or database operations.
 */
interface CartStore {
  
  /**
   * Save or update a cart
   * 
   * @param cart - Cart to persist
   * @returns Promise<void>
   */
  save: (cart: Cart) => Promise<void>;
  
  /**
   * Find cart by ID
   * 
   * @param cartId - Cart ID
   * @returns Promise<Cart | null> Cart if found, null otherwise
   */
  findById: (cartId: string) => Promise<Cart | null>;
  
  /**
   * Delete a cart
   * 
   * @param cartId - Cart ID
   * @returns Promise<boolean> true if cart was deleted, false if not found
   */
  delete: (cartId: string) => Promise<boolean>;
  
  /**
   * Check if cart exists
   * 
   * @param cartId - Cart ID
   * @returns Promise<boolean> true if cart exists
   */
  exists: (cartId: string) => Promise<boolean>;
  
  /**
   * Get all carts (for testing/admin purposes)
   * 
   * @returns Promise<Cart[]> All carts in store
   */
  findAll: () => Promise<Cart[]>;
  
  /**
   * Clear all carts (for testing purposes)
   * 
   * @returns Promise<void>
   */
  clear: () => Promise<void>;

  /**
   * Find active cart for a session
   * Returns the most recent non-expired cart for the session
   */
  findBySessionId: (sessionId: string) => Promise<Cart | null>;

  /**
   * Find all carts for a session (including expired)
   */
  findAllBySessionId: (sessionId: string) => Promise<Cart[]>;

  /**
   * Delete expired carts
   * Returns number of carts deleted
   */
  deleteExpired: () => Promise<number>;

  /**
   * Check if cart is expired
   */
  isExpired: (cartId: string) => Promise<boolean>;
}
```
