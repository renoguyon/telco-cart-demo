import type { DiscountStore } from '@/store/DiscountStore.js'
import type { ProductStore } from '@/store/ProductStore.js'
import type {
  CartPricing,
  DiscountApplicabilityCheck,
  DiscountEvaluation,
  LineItemPricing,
  PricingCalculationRequest
} from '@/types/domain/pricing.types.js'
import type { CartLineItemForValidation } from '@/types/domain/validation.types.js'
import type { DiscountSchedule } from '@/types/salesforce/discount.types.js'
import type { ProductFamily } from '@/types/salesforce/product.types.js'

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
export interface PricingService {
  /**
   * Calculate complete cart pricing with all discounts
   * Main entry point for pricing calculation
   *
   * @param request - Pricing calculation request with cart context
   * @returns Promise<CartPricing> Complete pricing breakdown
   */
  calculateCartPricing: (request: PricingCalculationRequest) => Promise<CartPricing>

  /**
   * Calculate pricing for a single line item
   *
   * @param productId - Product ID
   * @param quantity - Quantity
   * @returns Promise<LineItemPricing> Line item pricing breakdown
   */
  calculateLineItemPricing: (productId: string, quantity: number) => Promise<LineItemPricing>

  /**
   * Get all applicable discounts for a cart
   * Evaluates discount eligibility rules against cart state
   *
   * @param request - Pricing calculation request
   * @returns Promise<DiscountSchedule[]> List of applicable discounts
   */
  getApplicableDiscounts: (request: PricingCalculationRequest) => Promise<DiscountSchedule[]>

  /**
   * Check if a specific discount is applicable to the cart
   *
   * @param check - Discount applicability check parameters
   * @returns Promise<boolean> true if discount applies
   */
  isDiscountApplicable: (check: DiscountApplicabilityCheck) => Promise<boolean>

  /**
   * Apply a discount to calculate the discount amount
   * Pure calculation function
   *
   * @param discount - Discount schedule to apply
   * @param baseAmount - Base amount to apply discount to
   * @param quantity - Optional quantity for per-unit discounts
   * @returns number Calculated discount amount (always positive)
   */
  applyDiscount: (discount: DiscountSchedule, baseAmount: number, quantity?: number) => number

  /**
   * Detect bundle combinations in cart
   * Checks if cart contains product combinations that qualify for bundle discounts
   * Example: Internet + Mobile = Bundle credit
   *
   * @param lineItems - Cart line items
   * @returns Promise<DiscountSchedule[]> Applicable bundle discounts
   */
  detectBundleDiscounts: (lineItems: CartLineItemForValidation[]) => Promise<DiscountSchedule[]>

  /**
   * Calculate cart subtotals (before cart-level discounts)
   *
   * @param lineItemsPricing - Array of line item pricing
   * @returns object Subtotals for monthly and one-time charges
   */
  calculateSubtotals: (lineItemsPricing: LineItemPricing[]) => {
    subtotalMonthly: number
    subtotalOneTime: number
  }

  /**
   * Get base product pricing (before any discounts)
   *
   * @param productId - Product ID
   * @returns Promise<object> Base unit prices
   */
  getProductBasePricing: (productId: string) => Promise<{
    monthlyPrice: number
    oneTimeCharge: number
  }>
}

/**
 * Create PricingService instance
 */
export const createPricingService = (productStore: ProductStore, discountStore: DiscountStore): PricingService => {
  return {
    getProductBasePricing: async (productId: string) => {
      const product = await productStore.getCatalogProduct(productId)

      if (!product) {
        throw new Error(`Product not found: ${productId}`)
      }

      return {
        monthlyPrice: product.monthlyPrice,
        oneTimeCharge: product.oneTimeCharge
      }
    },

    applyDiscount: (discount: DiscountSchedule, baseAmount: number, quantity?: number) => {
      switch (discount.vlocity_cmt__DiscountType__c) {
        case 'Percentage': {
          const percentage = discount.vlocity_cmt__DiscountValue__c / 100
          return baseAmount * percentage
        }
        case 'Fixed': {
          // For Fixed discounts, apply per item if quantity provided
          if (quantity !== undefined && discount.vlocity_cmt__ApplyTo__c === 'LineItem') {
            return discount.vlocity_cmt__DiscountValue__c * quantity
          }
          return discount.vlocity_cmt__DiscountValue__c
        }
        case 'Override': {
          // Override sets a new price, so discount is difference
          return Math.max(0, baseAmount - discount.vlocity_cmt__DiscountValue__c)
        }
        default:
          return 0
      }
    },

    calculateLineItemPricing: async (productId: string, quantity: number) => {
      const pricing = await productStore.getCatalogProduct(productId)

      if (!pricing) {
        throw new Error(`Product not found: ${productId}`)
      }

      const subtotalMonthly = pricing.monthlyPrice * quantity
      const subtotalOneTime = pricing.oneTimeCharge * quantity

      // For now, no line-level discounts
      const lineItemPricing: LineItemPricing = {
        lineItemId: '', // Will be set by cart service
        productId,
        quantity,
        unitPriceMonthly: pricing.monthlyPrice,
        unitPriceOneTime: pricing.oneTimeCharge,
        subtotalMonthly,
        subtotalOneTime,
        lineDiscounts: [],
        totalLineDiscount: 0,
        totalMonthly: subtotalMonthly,
        totalOneTime: subtotalOneTime
      }

      return lineItemPricing
    },

    calculateSubtotals: (lineItemsPricing: LineItemPricing[]) => {
      const subtotalMonthly = lineItemsPricing.reduce((sum, item) => sum + item.totalMonthly, 0)
      const subtotalOneTime = lineItemsPricing.reduce((sum, item) => sum + item.totalOneTime, 0)

      return {
        subtotalMonthly,
        subtotalOneTime
      }
    },

    detectBundleDiscounts: async (lineItems: CartLineItemForValidation[]) => {
      const productFamilies = lineItems.map((item) => item.productFamily)
      const uniqueFamilies = new Set(productFamilies)

      // Check if cart has both Internet and Mobile
      const hasBundle = uniqueFamilies.has('Internet') && uniqueFamilies.has('Mobile')

      if (!hasBundle) {
        return []
      }

      // Get all active discounts
      const allDiscounts = await discountStore.getActiveDiscounts()

      // Filter for bundle discounts that require both Internet and Mobile
      return allDiscounts.filter((discount) => {
        const requiredFamilies = discount.vlocity_cmt__RequiredProductFamilies__c
        if (!requiredFamilies || requiredFamilies.length === 0) {
          return false
        }

        // Check if required families match cart families
        return requiredFamilies.every((family) => uniqueFamilies.has(family as ProductFamily))
      })
    },

    isDiscountApplicable: async (check: DiscountApplicabilityCheck) => {
      const discount = await discountStore.getDiscountById(check.discountId)

      if (!discount || !discount.IsActive) {
        return false
      }

      // Check required product families
      const requiredFamilies = discount.vlocity_cmt__RequiredProductFamilies__c
      if (requiredFamilies && requiredFamilies.length > 0) {
        const hasAllFamilies = requiredFamilies.every((family) => check.cartContext.productFamilies.includes(family))
        if (!hasAllFamilies) {
          return false
        }
      }

      // Check minimum quantity
      const minQuantity = discount.vlocity_cmt__MinimumQuantity__c
      if (minQuantity !== null && minQuantity !== undefined) {
        if (check.cartContext.totalQuantity < minQuantity) {
          return false
        }
      }

      // Check date range
      const now = new Date()
      if (discount.vlocity_cmt__EffectiveStartDate__c) {
        const startDate = new Date(discount.vlocity_cmt__EffectiveStartDate__c)
        if (now < startDate) {
          return false
        }
      }
      if (discount.vlocity_cmt__EffectiveEndDate__c) {
        const endDate = new Date(discount.vlocity_cmt__EffectiveEndDate__c)
        if (now > endDate) {
          return false
        }
      }

      return true
    },

    getApplicableDiscounts: async (request: PricingCalculationRequest) => {
      const bundleDiscounts = await discountStore.getActiveDiscounts()
      const lineItems = request.lineItems

      const productFamilies = lineItems.map((item) => item.productFamily)
      const uniqueFamilies = Array.from(new Set(productFamilies))
      const totalQuantity = lineItems.reduce((sum, item) => sum + item.quantity, 0)

      const applicable: DiscountSchedule[] = []

      for (const discount of bundleDiscounts) {
        const isApplicable = await discountStore.getDiscountById(discount.Id)

        if (!isApplicable) continue

        // Check required families
        const requiredFamilies = discount.vlocity_cmt__RequiredProductFamilies__c
        if (requiredFamilies && requiredFamilies.length > 0) {
          const hasAll = requiredFamilies.every((family) => uniqueFamilies.includes(family as ProductFamily))
          if (!hasAll) continue
        }

        // Check minimum quantity
        const minQty = discount.vlocity_cmt__MinimumQuantity__c
        if (minQty !== null && minQty !== undefined && totalQuantity < minQty) {
          continue
        }

        applicable.push(discount)
      }

      return applicable
    },

    calculateCartPricing: async (request: PricingCalculationRequest) => {
      // Calculate line items pricing
      const lineItemsPricing: LineItemPricing[] = []

      for (const lineItem of request.lineItems) {
        const pricing = await productStore.getCatalogProduct(lineItem.productId)

        if (!pricing) {
          throw new Error(`Product not found: ${lineItem.productId}`)
        }

        const subtotalMonthly = pricing.monthlyPrice * lineItem.quantity
        const subtotalOneTime = pricing.oneTimeCharge * lineItem.quantity

        lineItemsPricing.push({
          lineItemId: lineItem.id,
          productId: lineItem.productId,
          quantity: lineItem.quantity,
          unitPriceMonthly: pricing.monthlyPrice,
          unitPriceOneTime: pricing.oneTimeCharge,
          subtotalMonthly,
          subtotalOneTime,
          lineDiscounts: [],
          totalLineDiscount: 0,
          totalMonthly: subtotalMonthly,
          totalOneTime: subtotalOneTime
        })
      }

      // Calculate subtotals
      const subtotalMonthly = lineItemsPricing.reduce((sum, item) => sum + item.totalMonthly, 0)
      const subtotalOneTime = lineItemsPricing.reduce((sum, item) => sum + item.totalOneTime, 0)

      // Get applicable cart-level discounts
      const applicableDiscounts = await discountStore.getActiveDiscounts()

      const productFamilies = request.lineItems.map((item) => item.productFamily)
      const uniqueFamilies = Array.from(new Set(productFamilies))

      // Filter for applicable cart-level discounts
      const cartDiscounts: DiscountEvaluation[] = []
      let totalCartDiscount = 0

      for (const discount of applicableDiscounts) {
        if (discount.vlocity_cmt__ApplyTo__c !== 'Cart') continue

        // Check if discount requires specific product families
        const requiredFamilies = discount.vlocity_cmt__RequiredProductFamilies__c
        if (requiredFamilies && requiredFamilies.length > 0) {
          const hasAll = requiredFamilies.every((family) => uniqueFamilies.includes(family as ProductFamily))
          if (!hasAll) continue
        }

        // Calculate discount amount
        let discountAmount = 0
        if (discount.vlocity_cmt__DiscountType__c === 'Fixed') {
          discountAmount = discount.vlocity_cmt__DiscountValue__c
        } else if (discount.vlocity_cmt__DiscountType__c === 'Percentage') {
          discountAmount = subtotalMonthly * (discount.vlocity_cmt__DiscountValue__c / 100)
        }

        if (discountAmount > 0) {
          cartDiscounts.push({
            discountId: discount.Id,
            name: discount.Name,
            type: discount.vlocity_cmt__DiscountType__c,
            value: discount.vlocity_cmt__DiscountValue__c,
            appliedAmount: discountAmount,
            scope: discount.vlocity_cmt__ApplyTo__c
          })
          totalCartDiscount += discountAmount
        }
      }

      // Calculate final totals
      const totalMonthly = Math.max(0, subtotalMonthly - totalCartDiscount)
      const totalOneTime = subtotalOneTime
      const grandTotal = totalMonthly + totalOneTime

      return {
        cartId: request.cartId,
        lineItems: lineItemsPricing,
        subtotalMonthly,
        subtotalOneTime,
        cartDiscounts,
        totalCartDiscount,
        totalMonthly,
        totalOneTime,
        grandTotal,
        calculatedAt: new Date().toISOString()
      }
    }
  }
}
