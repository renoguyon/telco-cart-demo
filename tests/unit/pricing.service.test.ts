import { describe, it, expect, beforeEach } from 'vitest'
import { createPricingService } from '@/services/pricing/PricingService.js'
import { createProductStore } from '@/store/ProductStore.js'
import { createDiscountStore } from '@/store/DiscountStore.js'
import type { PricingService } from '@/services/pricing/PricingService.js'
import type { PricingCalculationRequest } from '@/types/domain/pricing.types.js'

describe('PricingService', () => {
  let pricingService: PricingService

  beforeEach(() => {
    const productStore = createProductStore()
    const discountStore = createDiscountStore()
    pricingService = createPricingService(productStore, discountStore)
  })

  describe('getProductBasePricing', () => {
    it('should return base pricing for Internet product', async () => {
      const pricing = await pricingService.getProductBasePricing('PROD-INT-001')

      expect(pricing.monthlyPrice).toBe(49.99)
      expect(pricing.oneTimeCharge).toBe(50.0)
    })

    it('should return base pricing for Mobile product', async () => {
      const pricing = await pricingService.getProductBasePricing('PROD-MOB-001')

      expect(pricing.monthlyPrice).toBe(35.0)
      expect(pricing.oneTimeCharge).toBe(25.0)
    })

    it('should throw error for non-existent product', async () => {
      await expect(pricingService.getProductBasePricing('NON-EXISTENT')).rejects.toThrow(
        'Product not found'
      )
    })
  })

  describe('calculateLineItemPricing', () => {
    it('should calculate pricing for single Internet product', async () => {
      const pricing = await pricingService.calculateLineItemPricing('PROD-INT-001', 1)

      expect(pricing.productId).toBe('PROD-INT-001')
      expect(pricing.quantity).toBe(1)
      expect(pricing.unitPriceMonthly).toBe(49.99)
      expect(pricing.unitPriceOneTime).toBe(50.0)
      expect(pricing.subtotalMonthly).toBe(49.99)
      expect(pricing.subtotalOneTime).toBe(50.0)
      expect(pricing.totalMonthly).toBe(49.99)
      expect(pricing.totalOneTime).toBe(50.0)
    })

    it('should calculate pricing for multiple Mobile lines', async () => {
      const pricing = await pricingService.calculateLineItemPricing('PROD-MOB-001', 3)

      expect(pricing.quantity).toBe(3)
      expect(pricing.unitPriceMonthly).toBe(35.0)
      expect(pricing.subtotalMonthly).toBe(105.0) // 35 * 3
      expect(pricing.unitPriceOneTime).toBe(25.0)
      expect(pricing.subtotalOneTime).toBe(75.0) // 25 * 3
    })

    it('should have no line-level discounts by default', async () => {
      const pricing = await pricingService.calculateLineItemPricing('PROD-INT-001', 1)

      expect(pricing.lineDiscounts).toHaveLength(0)
      expect(pricing.totalLineDiscount).toBe(0)
    })
  })

  describe('calculateSubtotals', () => {
    it('should calculate subtotals for single line item', async () => {
      const lineItem = await pricingService.calculateLineItemPricing('PROD-INT-001', 1)
      const subtotals = pricingService.calculateSubtotals([lineItem])

      expect(subtotals.subtotalMonthly).toBe(49.99)
      expect(subtotals.subtotalOneTime).toBe(50.0)
    })

    it('should calculate subtotals for multiple line items', async () => {
      const internet = await pricingService.calculateLineItemPricing('PROD-INT-001', 1)
      const mobile = await pricingService.calculateLineItemPricing('PROD-MOB-001', 2)

      const subtotals = pricingService.calculateSubtotals([internet, mobile])

      expect(subtotals.subtotalMonthly).toBeCloseTo(119.99, 2) // 49.99 + (35 * 2)
      expect(subtotals.subtotalOneTime).toBeCloseTo(100.0, 2) // 50 + (25 * 2)
    })

    it('should return zero for empty array', () => {
      const subtotals = pricingService.calculateSubtotals([])

      expect(subtotals.subtotalMonthly).toBe(0)
      expect(subtotals.subtotalOneTime).toBe(0)
    })
  })

  describe('detectBundleDiscounts', () => {
    it('should detect bundle discount for Internet + Mobile', async () => {
      const lineItems = [
        {
          id: 'LINE-1',
          productId: 'PROD-INT-001',
          productFamily: 'Internet' as const,
          quantity: 1
        },
        {
          id: 'LINE-2',
          productId: 'PROD-MOB-001',
          productFamily: 'Mobile' as const,
          quantity: 2
        }
      ]

      const discounts = await pricingService.detectBundleDiscounts(lineItems)

      expect(discounts.length).toBeGreaterThan(0)
      expect(discounts[0].Name).toBe('Internet + Mobile Bundle Credit')
    })

    it('should not detect bundle discount for Internet only', async () => {
      const lineItems = [
        {
          id: 'LINE-1',
          productId: 'PROD-INT-001',
          productFamily: 'Internet' as const,
          quantity: 1
        }
      ]

      const discounts = await pricingService.detectBundleDiscounts(lineItems)

      expect(discounts).toHaveLength(0)
    })

    it('should not detect bundle discount for Mobile only', async () => {
      const lineItems = [
        {
          id: 'LINE-1',
          productId: 'PROD-MOB-001',
          productFamily: 'Mobile' as const,
          quantity: 2
        }
      ]

      const discounts = await pricingService.detectBundleDiscounts(lineItems)

      expect(discounts).toHaveLength(0)
    })

    it('should return empty array for empty cart', async () => {
      const discounts = await pricingService.detectBundleDiscounts([])

      expect(discounts).toHaveLength(0)
    })
  })

  describe('calculateCartPricing', () => {
    it('should calculate pricing for single Internet product', async () => {
      const request: PricingCalculationRequest = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-001',
            productFamily: 'Internet',
            quantity: 1
          }
        ]
      }

      const pricing = await pricingService.calculateCartPricing(request)

      expect(pricing.cartId).toBe('CART-123')
      expect(pricing.lineItems).toHaveLength(1)
      expect(pricing.subtotalMonthly).toBe(49.99)
      expect(pricing.subtotalOneTime).toBe(50.0)
      expect(pricing.totalMonthly).toBeCloseTo(49.99, 2)
      expect(pricing.totalOneTime).toBeCloseTo(50.0, 2)
      expect(pricing.grandTotal).toBeCloseTo(99.99, 2)
      expect(pricing.cartDiscounts).toHaveLength(0)
    })

    it('should calculate pricing for single Mobile product', async () => {
      const request: PricingCalculationRequest = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-MOB-001',
            productFamily: 'Mobile',
            quantity: 3
          }
        ]
      }

      const pricing = await pricingService.calculateCartPricing(request)

      expect(pricing.subtotalMonthly).toBe(105.0) // 35 * 3
      expect(pricing.subtotalOneTime).toBe(75.0) // 25 * 3
      expect(pricing.grandTotal).toBe(180.0)
    })

    it('should apply bundle discount for Internet + Mobile', async () => {
      const request: PricingCalculationRequest = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-001',
            productFamily: 'Internet',
            quantity: 1
          },
          {
            id: 'LINE-2',
            productId: 'PROD-MOB-001',
            productFamily: 'Mobile',
            quantity: 2
          }
        ]
      }

      const pricing = await pricingService.calculateCartPricing(request)

      // Subtotal: 49.99 (internet) + 70 (mobile) = 119.99
      expect(pricing.subtotalMonthly).toBeCloseTo(119.99, 2)

      // Should have bundle discount
      expect(pricing.cartDiscounts.length).toBeGreaterThan(0)
      const bundleDiscount = pricing.cartDiscounts.find((d) => d.name.includes('Bundle'))
      expect(bundleDiscount).toBeDefined()
      expect(bundleDiscount?.appliedAmount).toBe(25.0)

      // Total monthly after discount: 119.99 - 25 = 94.99
      expect(pricing.totalMonthly).toBeCloseTo(94.99, 2)
      expect(pricing.totalCartDiscount).toBe(25.0)
    })

    it('should calculate first month total correctly with bundle', async () => {
      const request: PricingCalculationRequest = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-001',
            productFamily: 'Internet',
            quantity: 1
          },
          {
            id: 'LINE-2',
            productId: 'PROD-MOB-001',
            productFamily: 'Mobile',
            quantity: 2
          }
        ]
      }

      const pricing = await pricingService.calculateCartPricing(request)

      // Monthly: 94.99 (after discount)
      // One-time: 50 (internet) + 50 (mobile) = 100
      // Grand total: 94.99 + 100 = 194.99
      expect(pricing.grandTotal).toBe(194.99)
    })

    it('should handle empty cart', async () => {
      const request: PricingCalculationRequest = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        lineItems: []
      }

      const pricing = await pricingService.calculateCartPricing(request)

      expect(pricing.lineItems).toHaveLength(0)
      expect(pricing.subtotalMonthly).toBe(0)
      expect(pricing.subtotalOneTime).toBe(0)
      expect(pricing.totalMonthly).toBe(0)
      expect(pricing.totalOneTime).toBe(0)
      expect(pricing.grandTotal).toBe(0)
      expect(pricing.cartDiscounts).toHaveLength(0)
    })

    it('should include calculation timestamp', async () => {
      const request: PricingCalculationRequest = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-001',
            productFamily: 'Internet',
            quantity: 1
          }
        ]
      }

      const pricing = await pricingService.calculateCartPricing(request)

      expect(pricing.calculatedAt).toBeDefined()
      expect(new Date(pricing.calculatedAt).getTime()).toBeLessThanOrEqual(new Date().getTime())
    })

    it('should handle high-value bundle correctly', async () => {
      const request: PricingCalculationRequest = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-003', // Fiber 1000 - $99.99
            productFamily: 'Internet',
            quantity: 1
          },
          {
            id: 'LINE-2',
            productId: 'PROD-MOB-004', // Unlimited 5G - $75
            productFamily: 'Mobile',
            quantity: 1
          }
        ]
      }

      const pricing = await pricingService.calculateCartPricing(request)

      // Subtotal: 99.99 + 75 = 174.99
      expect(pricing.subtotalMonthly).toBe(174.99)

      // With bundle discount: 174.99 - 25 = 149.99
      expect(pricing.totalMonthly).toBe(149.99)
    })
  })

  describe('getApplicableDiscounts', () => {
    it('should return bundle discount for Internet + Mobile cart', async () => {
      const request: PricingCalculationRequest = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-001',
            productFamily: 'Internet',
            quantity: 1
          },
          {
            id: 'LINE-2',
            productId: 'PROD-MOB-001',
            productFamily: 'Mobile',
            quantity: 2
          }
        ]
      }

      const discounts = await pricingService.getApplicableDiscounts(request)

      expect(discounts.length).toBeGreaterThan(0)
      const bundleDiscount = discounts.find((d) => d.Name.includes('Bundle'))
      expect(bundleDiscount).toBeDefined()
    })

    it('should return no discounts for Internet only', async () => {
      const request: PricingCalculationRequest = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-001',
            productFamily: 'Internet',
            quantity: 1
          }
        ]
      }

      const discounts = await pricingService.getApplicableDiscounts(request)

      const bundleDiscount = discounts.find((d) => d.Name.includes('Bundle'))
      expect(bundleDiscount).toBeUndefined()
    })

    it('should return empty array for empty cart', async () => {
      const request: PricingCalculationRequest = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        lineItems: []
      }

      const discounts = await pricingService.getApplicableDiscounts(request)

      expect(discounts).toHaveLength(0)
    })
  })
})
