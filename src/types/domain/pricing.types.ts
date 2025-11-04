import type { CartLineItemForValidation } from './validation.types.js'
import type { DiscountScope, DiscountType } from '../salesforce/discount.types.js'

/**
 * Discount rule evaluation result
 */
export interface DiscountEvaluation {
  discountId: string
  name: string
  type: DiscountType
  value: number
  appliedAmount: number // Calculated discount amount
  scope: DiscountScope
}

/**
 * Line item pricing breakdown
 */
export interface LineItemPricing {
  lineItemId: string
  productId: string
  quantity: number

  // Base pricing
  unitPriceMonthly: number
  unitPriceOneTime: number

  // Subtotals (before discounts)
  subtotalMonthly: number // unitPriceMonthly * quantity
  subtotalOneTime: number // unitPriceOneTime * quantity

  // Line-level discounts
  lineDiscounts: DiscountEvaluation[]
  totalLineDiscount: number

  // Totals (after line discounts)
  totalMonthly: number
  totalOneTime: number
}

/**
 * Complete cart pricing breakdown
 */
export interface CartPricing {
  cartId: string

  // Line items pricing
  lineItems: LineItemPricing[]

  // Cart subtotals (sum of all line items before cart-level discounts)
  subtotalMonthly: number
  subtotalOneTime: number

  // Cart-level discounts (e.g., bundle credits)
  cartDiscounts: DiscountEvaluation[]
  totalCartDiscount: number

  // Final totals
  totalMonthly: number // Recurring monthly charge
  totalOneTime: number // Installation/activation fees
  grandTotal: number // First month total (totalMonthly + totalOneTime)

  // Calculation metadata
  calculatedAt: string // ISO timestamp
}

/**
 * Pricing calculation request
 */
export interface PricingCalculationRequest {
  cartId: string
  postalCode: string
  lineItems: CartLineItemForValidation[]
}

/**
 * Discount applicability check
 */
export interface DiscountApplicabilityCheck {
  discountId: string
  cartContext: {
    productFamilies: string[]
    totalQuantity: number
    lineItemCount: number
  }
}
