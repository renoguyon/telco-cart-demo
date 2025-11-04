import type { Cart, CartSummary } from '../domain/cart.types.js'
import type { CatalogProduct } from '../domain/catalog.types.js'
import type { Session } from '../domain/session.types.js'
import type { ValidationResult } from '../domain/validation.types.js'
import type { EligibilityResult } from '../salesforce/eligibility.types.js'

/**
 * Create session response
 */
export interface CreateSessionResponse {
  session: Session
}

/**
 * Check eligibility response
 */
export interface CheckEligibilityResponse {
  result: EligibilityResult
}

/**
 * Get catalog response
 */
export interface GetCatalogResponse {
  products: CatalogProduct[]
  totalCount: number
}

/**
 * Get product details response
 */
export interface GetProductResponse {
  product: CatalogProduct
}

/**
 * Initialize cart response
 */
export interface InitializeCartResponse {
  cart: Cart
}

/**
 * Get cart response
 */
export interface GetCartResponse {
  cart: Cart
}

/**
 * Add to cart response
 */
export interface AddToCartResponse {
  cart: Cart
  replaced?: boolean // true if existing product family was replaced
}

/**
 * Update line item response
 */
export interface UpdateLineItemResponse {
  cart: Cart
}

/**
 * Remove line item response
 */
export interface RemoveLineItemResponse {
  cart: Cart
}

/**
 * Get cart summary response
 */
export interface GetCartSummaryResponse {
  summary: CartSummary
}

/**
 * Validate cart response
 */
export interface ValidateCartResponse {
  validation: ValidationResult
}

/**
 * Clear cart response
 */
export interface ClearCartResponse {
  cart: Cart // Empty cart with preserved context
}

/**
 * Error response
 */
export interface ErrorResponse {
  error: string // Error code
  message: string // Human-readable message
  details?: unknown // Optional context
}
