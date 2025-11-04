import type { CartPricing } from './pricing.types.js'
import type { ServiceAvailability } from '../salesforce/eligibility.types.js'
import type { InfrastructureType, ProductFamily } from '../salesforce/product.types.js'

/**
 * Cart state enum
 */
export type CartState = 'draft' | 'active' | 'priced' | 'validated' | 'submitted'

/**
 * Cart line item
 */
export interface CartLineItem {
  id: string
  productId: string
  productName: string
  productCode: string
  productFamily: ProductFamily
  quantity: number

  // Pricing
  unitPriceMonthly: number
  unitPriceOneTime: number
  totalMonthly: number
  totalOneTime: number

  // Metadata
  addedAt: string // ISO timestamp
  requiredInfrastructure?: InfrastructureType
}

/**
 * Complete cart object
 * Maps to Salesforce Order/Quote
 */
export interface Cart {
  id: string
  sessionId: string
  state: CartState

  // Context
  postalCode: string
  eligibility: ServiceAvailability

  // Line items
  lineItems: CartLineItem[]

  // Pricing
  pricing: CartPricing

  // Metadata
  createdAt: string // ISO timestamp
  updatedAt: string // ISO timestamp
  expiresAt: string // ISO timestamp (30 minutes from last activity)
}

/**
 * Cart summary for display
 */
export interface CartSummary {
  cartId: string
  state: CartState
  itemCount: number

  // Quick pricing overview
  monthlyTotal: number
  oneTimeTotal: number
  discountTotal: number
  grandTotal: number

  // Applied discounts summary
  appliedDiscounts: Array<{
    name: string
    amount: number
  }>
}

/**
 * Cart initialization request
 */
export interface CartInitializationRequest {
  postalCode: string
  sessionId: string
}

/**
 * Add product to cart request
 */
export interface AddToCartRequest {
  cartId: string
  productId: string
  quantity?: number // Default: 1
}

/**
 * Update line item quantity request
 */
export interface UpdateLineItemRequest {
  cartId: string
  lineItemId: string
  newQuantity: number
}

/**
 * Remove line item request
 */
export interface RemoveLineItemRequest {
  cartId: string
  lineItemId: string
}
