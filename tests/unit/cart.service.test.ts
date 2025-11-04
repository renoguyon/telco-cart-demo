import { describe, it, expect, beforeEach } from 'vitest'
import { createCartService, type CartService } from '@/services/cart/CartService.js'
import { createCatalogService } from '@/services/catalog/CatalogService.js'
import { createEligibilityService } from '@/services/eligibility/EligibilityService.js'
import { createPricingService } from '@/services/pricing/PricingService.js'
import { createValidationService } from '@/services/validation/ValidationService.js'
import { createCartStore } from '@/store/CartStore.js'
import { createDiscountStore } from '@/store/DiscountStore.js'
import { createEligibilityStore } from '@/store/EligibilityStore.js'
import { createProductStore } from '@/store/ProductStore.js'

describe('CartService', () => {
  let cartService: CartService

  beforeEach(() => {
    const cartStore = createCartStore()
    const productStore = createProductStore()
    const eligibilityStore = createEligibilityStore()
    const discountStore = createDiscountStore()

    const eligibilityService = createEligibilityService(eligibilityStore)
    const catalogService = createCatalogService(productStore, eligibilityService)
    const validationService = createValidationService(productStore)
    const pricingService = createPricingService(productStore, discountStore)

    cartService = createCartService({
      cartStore,
      eligibilityService,
      catalogService,
      validationService,
      pricingService
    })
  })

  describe('initializeCart', () => {
    it('should create a new cart with valid postal code', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      expect(cart.id).toMatch(/^CART-/)
      expect(cart.sessionId).toBe('SESSION-123')
      expect(cart.state).toBe('draft')
      expect(cart.postalCode).toBe('H3B2G7')
      expect(cart.eligibility.fiber).toBe(true)
      expect(cart.lineItems).toHaveLength(0)
      expect(cart.pricing.grandTotal).toBe(0)
    })

    it('should throw error for invalid postal code format', async () => {
      await expect(
        cartService.initializeCart({
          postalCode: 'INVALID',
          sessionId: 'SESSION-123'
        })
      ).rejects.toThrow('Invalid postal code format')
    })

    it('should set expiration time', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      const expiresAt = new Date(cart.expiresAt)
      const now = new Date()
      const diffMinutes = (expiresAt.getTime() - now.getTime()) / (1000 * 60)

      expect(diffMinutes).toBeGreaterThan(29)
      expect(diffMinutes).toBeLessThanOrEqual(30)
    })
  })

  describe('getCart', () => {
    it('should retrieve existing cart', async () => {
      const createdCart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      const retrievedCart = await cartService.getCart(createdCart.id)

      expect(retrievedCart).not.toBeNull()
      expect(retrievedCart?.id).toBe(createdCart.id)
    })

    it('should return null for non-existent cart', async () => {
      const cart = await cartService.getCart('NON-EXISTENT')
      expect(cart).toBeNull()
    })
  })

  describe('addToCart', () => {
    it('should add Internet product to empty cart', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      const updatedCart = await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001',
        quantity: 1
      })

      expect(updatedCart.lineItems).toHaveLength(1)
      expect(updatedCart.lineItems[0].productId).toBe('PROD-INT-001')
      expect(updatedCart.lineItems[0].productFamily).toBe('Internet')
      expect(updatedCart.lineItems[0].quantity).toBe(1)
      expect(updatedCart.state).toBe('active')
    })

    it('should add Mobile product with multiple lines', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      const updatedCart = await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-MOB-001',
        quantity: 3
      })

      expect(updatedCart.lineItems).toHaveLength(1)
      expect(updatedCart.lineItems[0].quantity).toBe(3)
    })

    it('should replace existing Internet product when adding another Internet product', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const updatedCart = await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-002'
      })

      expect(updatedCart.lineItems).toHaveLength(1)
      expect(updatedCart.lineItems[0].productId).toBe('PROD-INT-002')
    })

    it('should allow both Internet and Mobile products (bundle)', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const updatedCart = await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-MOB-001',
        quantity: 2
      })

      expect(updatedCart.lineItems).toHaveLength(2)
      expect(updatedCart.lineItems.some((i) => i.productFamily === 'Internet')).toBe(true)
      expect(updatedCart.lineItems.some((i) => i.productFamily === 'Mobile')).toBe(true)
    })

    it('should apply bundle discount for Internet + Mobile', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const updatedCart = await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-MOB-001',
        quantity: 2
      })

      expect(updatedCart.pricing.cartDiscounts.length).toBeGreaterThan(0)
      const bundleDiscount = updatedCart.pricing.cartDiscounts.find((d) => d.name.includes('Bundle'))
      expect(bundleDiscount).toBeDefined()
      expect(bundleDiscount?.appliedAmount).toBe(25.0)
    })

    it('should throw error for ineligible product', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'G1R4P5', // DSL only, no fiber
        sessionId: 'SESSION-123'
      })

      await expect(
        cartService.addToCart({
          cartId: cart.id,
          productId: 'PROD-INT-001' // Fiber product
        })
      ).rejects.toThrow()
    })

    it('should throw error for invalid quantity', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await expect(
        cartService.addToCart({
          cartId: cart.id,
          productId: 'PROD-MOB-001',
          quantity: 15 // Max is 10
        })
      ).rejects.toThrow()
    })

    it('should extend cart expiration on add', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      const originalExpiration = new Date(cart.expiresAt)

      // Wait a moment
      await new Promise((resolve) => setTimeout(resolve, 100))

      const updatedCart = await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const newExpiration = new Date(updatedCart.expiresAt)
      expect(newExpiration.getTime()).toBeGreaterThan(originalExpiration.getTime())
    })
  })

  describe('updateLineItemQuantity', () => {
    it('should update Mobile line quantity', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      const cartWithProduct = await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-MOB-001',
        quantity: 2
      })

      const lineItemId = cartWithProduct.lineItems[0].id

      const updatedCart = await cartService.updateLineItemQuantity({
        cartId: cart.id,
        lineItemId,
        newQuantity: 5
      })

      expect(updatedCart.lineItems[0].quantity).toBe(5)
    })

    it('should recalculate pricing after quantity update', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      const cartWithProduct = await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-MOB-001',
        quantity: 2
      })

      const originalTotal = cartWithProduct.pricing.totalMonthly
      const lineItemId = cartWithProduct.lineItems[0].id

      const updatedCart = await cartService.updateLineItemQuantity({
        cartId: cart.id,
        lineItemId,
        newQuantity: 4
      })

      expect(updatedCart.pricing.totalMonthly).toBeGreaterThan(originalTotal)
    })

    it('should throw error for invalid quantity', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      const cartWithProduct = await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-MOB-001',
        quantity: 2
      })

      const lineItemId = cartWithProduct.lineItems[0].id

      await expect(
        cartService.updateLineItemQuantity({
          cartId: cart.id,
          lineItemId,
          newQuantity: 15 // Max is 10
        })
      ).rejects.toThrow()
    })
  })

  describe('removeLineItem', () => {
    it('should remove line item from cart', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      const cartWithProduct = await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const lineItemId = cartWithProduct.lineItems[0].id

      const updatedCart = await cartService.removeLineItem({
        cartId: cart.id,
        lineItemId
      })

      expect(updatedCart.lineItems).toHaveLength(0)
      expect(updatedCart.state).toBe('draft')
      expect(updatedCart.pricing.grandTotal).toBe(0)
    })

    it('should remove bundle discount when removing Internet product', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const cartWithBundle = await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-MOB-001'
      })

      expect(cartWithBundle.pricing.cartDiscounts.length).toBeGreaterThan(0)

      const internetLineItem = cartWithBundle.lineItems.find((i) => i.productFamily === 'Internet')!

      const updatedCart = await cartService.removeLineItem({
        cartId: cart.id,
        lineItemId: internetLineItem.id
      })

      expect(updatedCart.pricing.cartDiscounts).toHaveLength(0)
    })
  })

  describe('clearCart', () => {
    it('should clear all items from cart', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-MOB-001'
      })

      const clearedCart = await cartService.clearCart(cart.id)

      expect(clearedCart.lineItems).toHaveLength(0)
      expect(clearedCart.state).toBe('draft')
      expect(clearedCart.pricing.grandTotal).toBe(0)
      expect(clearedCart.postalCode).toBe('H3B2G7') // Context preserved
    })
  })

  describe('getCartSummary', () => {
    it('should return cart summary', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const summary = await cartService.getCartSummary(cart.id)

      expect(summary.cartId).toBe(cart.id)
      expect(summary.itemCount).toBe(1)
      expect(summary.monthlyTotal).toBeGreaterThan(0)
      expect(summary.grandTotal).toBeGreaterThan(0)
    })

    it('should include discount information in summary', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-MOB-001'
      })

      const summary = await cartService.getCartSummary(cart.id)

      expect(summary.appliedDiscounts.length).toBeGreaterThan(0)
      expect(summary.discountTotal).toBe(25.0)
    })
  })

  describe('validateCart', () => {
    it('should validate cart with valid products', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const validation = await cartService.validateCart(cart.id)

      expect(validation.isValid).toBe(true)
      expect(validation.errors).toHaveLength(0)
    })

    it('should validate empty cart', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      const validation = await cartService.validateCart(cart.id)

      expect(validation.isValid).toBe(true)
    })
  })

  describe('hasProductFamily', () => {
    it('should return true when cart has Internet product', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const hasInternet = await cartService.hasProductFamily(cart.id, 'Internet')
      expect(hasInternet).toBe(true)
    })

    it('should return false when cart does not have Mobile product', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const hasMobile = await cartService.hasProductFamily(cart.id, 'Mobile')
      expect(hasMobile).toBe(false)
    })
  })

  describe('getLineItemByFamily', () => {
    it('should return line item for Internet family', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const lineItem = await cartService.getLineItemByFamily(cart.id, 'Internet')

      expect(lineItem).not.toBeNull()
      expect(lineItem?.productFamily).toBe('Internet')
      expect(lineItem?.productId).toBe('PROD-INT-001')
    })

    it('should return null when family not in cart', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      const lineItem = await cartService.getLineItemByFamily(cart.id, 'Mobile')

      expect(lineItem).toBeNull()
    })
  })

  describe('recalculatePricing', () => {
    it('should recalculate cart pricing', async () => {
      const cart = await cartService.initializeCart({
        postalCode: 'H3B2G7',
        sessionId: 'SESSION-123'
      })

      await cartService.addToCart({
        cartId: cart.id,
        productId: 'PROD-INT-001'
      })

      const recalculated = await cartService.recalculatePricing(cart.id)

      expect(recalculated.pricing).toBeDefined()
      expect(recalculated.pricing.calculatedAt).toBeDefined()
    })
  })
})
