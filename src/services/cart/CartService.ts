import { randomUUID } from 'crypto'

import { CART_CONFIG } from './cart.config.js'

import type { CatalogService } from '@/services/catalog/CatalogService.js'
import type { EligibilityService } from '@/services/eligibility/EligibilityService.js'
import type { PricingService } from '@/services/pricing/PricingService.js'
import type { ValidationService } from '@/services/validation/ValidationService.js'
import type { CartStore } from '@/store/CartStore.js'
import type {
  AddToCartRequest,
  Cart,
  CartInitializationRequest,
  CartLineItem,
  CartSummary,
  RemoveLineItemRequest,
  UpdateLineItemRequest
} from '@/types/domain/cart.types.js'
import type { ValidationResult } from '@/types/domain/validation.types.js'
import type { ProductFamily } from '@/types/salesforce/product.types.js'

/**
 * CartService dependencies
 */
export interface CreateCartServiceArgs {
  cartStore: CartStore
  eligibilityService: EligibilityService
  catalogService: CatalogService
  validationService: ValidationService
  pricingService: PricingService
}

/**
 * CartService
 *
 * Main orchestrator for cart operations and lifecycle management.
 * Simulates Salesforce Communications Cloud Order/Quote management APIs.
 */
export interface CartService {
  initializeCart: (request: CartInitializationRequest & { sessionId: string }) => Promise<Cart>
  getCart: (cartId: string) => Promise<Cart | null>
  getOrCreateCartForSession: (sessionId: string, postalCode?: string) => Promise<Cart>
  extendCartExpiration: (cartId: string, additionalMinutes?: number) => Promise<Cart>
  cleanupExpiredCarts: () => Promise<number>
  addToCart: (request: AddToCartRequest) => Promise<Cart>
  updateLineItemQuantity: (request: UpdateLineItemRequest) => Promise<Cart>
  removeLineItem: (request: RemoveLineItemRequest) => Promise<Cart>
  recalculatePricing: (cartId: string) => Promise<Cart>
  getCartSummary: (cartId: string) => Promise<CartSummary>
  validateCart: (cartId: string) => Promise<ValidationResult>
  clearCart: (cartId: string) => Promise<Cart>
  hasProductFamily: (cartId: string, family: ProductFamily) => Promise<boolean>
  getLineItemByFamily: (cartId: string, family: ProductFamily) => Promise<CartLineItem | null>
}

/**
 * Create CartService instance
 */
export const createCartService = (deps: CreateCartServiceArgs): CartService => {
  const { cartStore, eligibilityService, catalogService, validationService, pricingService } = deps

  /**
   * Create expiration date
   */
  const createExpirationDate = (minutes: number = CART_CONFIG.EXPIRATION_TIME_MINUTES): string => {
    const date = new Date()
    date.setMinutes(date.getMinutes() + minutes)
    return date.toISOString()
  }

  return {
    initializeCart: async (request) => {
      // Validate postal code format
      const isValidFormat = eligibilityService.validatePostalCodeFormat(request.postalCode)
      if (!isValidFormat) {
        throw new Error(`Invalid postal code format: ${request.postalCode}`)
      }

      // Check eligibility
      const eligibilityResult = await eligibilityService.checkEligibility(request.postalCode)

      // Create empty cart
      const now = new Date().toISOString()
      const cart: Cart = {
        id: `CART-${randomUUID()}`,
        sessionId: request.sessionId,
        state: 'draft',
        postalCode: eligibilityResult.postalCode,
        eligibility: eligibilityResult.eligibility,
        lineItems: [],
        pricing: {
          cartId: '',
          lineItems: [],
          subtotalMonthly: 0,
          subtotalOneTime: 0,
          cartDiscounts: [],
          totalCartDiscount: 0,
          totalMonthly: 0,
          totalOneTime: 0,
          grandTotal: 0,
          calculatedAt: now
        },
        createdAt: now,
        updatedAt: now,
        expiresAt: createExpirationDate()
      }

      cart.pricing.cartId = cart.id

      // Persist to store
      await cartStore.save(cart)

      return cart
    },

    getCart: async (cartId: string) => {
      return await cartStore.findById(cartId)
    },

    getOrCreateCartForSession: async (sessionId: string, postalCode?: string) => {
      // Try to find existing cart for session
      const existingCart = await cartStore.findBySessionId(sessionId)

      if (existingCart) {
        return existingCart
      }

      // Create new cart if postal code provided
      if (!postalCode) {
        throw new Error('Postal code required to create new cart')
      }

      return await cartStore.findBySessionId(sessionId).then(async (cart) => {
        if (cart) return cart

        const eligibilityResult = await eligibilityService.checkEligibility(postalCode)
        const now = new Date().toISOString()
        const newCart: Cart = {
          id: `CART-${randomUUID()}`,
          sessionId,
          state: 'draft',
          postalCode: eligibilityResult.postalCode,
          eligibility: eligibilityResult.eligibility,
          lineItems: [],
          pricing: {
            cartId: '',
            lineItems: [],
            subtotalMonthly: 0,
            subtotalOneTime: 0,
            cartDiscounts: [],
            totalCartDiscount: 0,
            totalMonthly: 0,
            totalOneTime: 0,
            grandTotal: 0,
            calculatedAt: now
          },
          createdAt: now,
          updatedAt: now,
          expiresAt: createExpirationDate()
        }
        newCart.pricing.cartId = newCart.id
        await cartStore.save(newCart)
        return newCart
      })
    },

    extendCartExpiration: async (cartId: string, additionalMinutes = 30) => {
      const cart = await cartStore.findById(cartId)
      if (!cart) {
        throw new Error(`Cart not found: ${cartId}`)
      }

      const expiresAt = new Date()
      expiresAt.setMinutes(expiresAt.getMinutes() + additionalMinutes)

      const updatedCart: Cart = {
        ...cart,
        expiresAt: expiresAt.toISOString(),
        updatedAt: new Date().toISOString()
      }

      await cartStore.save(updatedCart)
      return updatedCart
    },

    cleanupExpiredCarts: async () => {
      return await cartStore.deleteExpired()
    },

    addToCart: async (request) => {
      // 1. Validate cart exists
      const cart = await cartStore.findById(request.cartId)
      if (!cart) {
        throw new Error(`Cart not found: ${request.cartId}`)
      }

      // 2. Get product details
      const product = await catalogService.getProductById(request.productId)
      if (!product) {
        throw new Error(`Product not found: ${request.productId}`)
      }

      const quantity = request.quantity ?? 1

      // 3. Check product eligibility
      const isEligible = await catalogService.isProductEligible(request.productId, cart.postalCode)
      if (!isEligible) {
        throw new Error(`Product ${request.productId} is not eligible for postal code ${cart.postalCode}`)
      }

      // 4. Validate addition
      const validationResult = await validationService.validateProductAddition({
        productId: request.productId,
        productFamily: product.family,
        quantity,
        requiredInfrastructure: product.requiredInfrastructure,
        currentCart: {
          cartId: cart.id,
          postalCode: cart.postalCode,
          eligibility: cart.eligibility,
          lineItems: cart.lineItems.map((item) => ({
            id: item.id,
            productId: item.productId,
            productFamily: item.productFamily,
            quantity: item.quantity,
            requiredInfrastructure: item.requiredInfrastructure
          }))
        }
      })

      if (!validationResult.isValid) {
        throw new Error(`Validation failed: ${validationResult.errors.map((e) => e.message).join(', ')}`)
      }

      // 5. Check if product family already exists - if yes, REPLACE
      const existingLineItemIndex = cart.lineItems.findIndex((item) => item.productFamily === product.family)

      const newLineItem: CartLineItem = {
        id: existingLineItemIndex >= 0 ? cart.lineItems[existingLineItemIndex].id : `LINE-${randomUUID()}`,
        productId: product.id,
        productName: product.name,
        productCode: product.productCode,
        productFamily: product.family,
        quantity,
        unitPriceMonthly: product.monthlyPrice,
        unitPriceOneTime: product.oneTimeCharge,
        totalMonthly: product.monthlyPrice * quantity,
        totalOneTime: product.oneTimeCharge * quantity,
        addedAt: new Date().toISOString(),
        requiredInfrastructure: product.requiredInfrastructure
      }

      let updatedLineItems: CartLineItem[]
      if (existingLineItemIndex >= 0) {
        // Replace existing line item
        updatedLineItems = [...cart.lineItems]
        updatedLineItems[existingLineItemIndex] = newLineItem
      } else {
        // Add new line item
        updatedLineItems = [...cart.lineItems, newLineItem]
      }

      // 6. Recalculate pricing
      const pricingRequest = {
        cartId: cart.id,
        postalCode: cart.postalCode,
        lineItems: updatedLineItems.map((item) => ({
          id: item.id,
          productId: item.productId,
          productFamily: item.productFamily,
          quantity: item.quantity,
          requiredInfrastructure: item.requiredInfrastructure
        }))
      }

      const pricing = await pricingService.calculateCartPricing(pricingRequest)

      // Update line items with calculated pricing
      const lineItemsWithPricing = updatedLineItems.map((item) => {
        const itemPricing = pricing.lineItems.find((p) => p.lineItemId === item.id || p.productId === item.productId)
        if (itemPricing) {
          return {
            ...item,
            totalMonthly: itemPricing.totalMonthly,
            totalOneTime: itemPricing.totalOneTime
          }
        }
        return item
      })

      // 7. Update cart state to 'active'
      const updatedCart: Cart = {
        ...cart,
        state: 'active',
        lineItems: lineItemsWithPricing,
        pricing,
        updatedAt: new Date().toISOString(),
        expiresAt: CART_CONFIG.AUTO_EXTEND_ON_UPDATE ? createExpirationDate() : cart.expiresAt
      }

      // 8. Persist to store
      await cartStore.save(updatedCart)

      return updatedCart
    },

    updateLineItemQuantity: async (request) => {
      // 1. Validate cart and line item exist
      const cart = await cartStore.findById(request.cartId)
      if (!cart) {
        throw new Error(`Cart not found: ${request.cartId}`)
      }

      const lineItem = cart.lineItems.find((item) => item.id === request.lineItemId)
      if (!lineItem) {
        throw new Error(`Line item not found: ${request.lineItemId}`)
      }

      // 2. Validate new quantity
      const validationResult = await validationService.validateQuantityUpdate({
        lineItemId: request.lineItemId,
        productId: lineItem.productId,
        currentQuantity: lineItem.quantity,
        newQuantity: request.newQuantity,
        productFamily: lineItem.productFamily
      })

      if (!validationResult.isValid) {
        throw new Error(`Validation failed: ${validationResult.errors.map((e) => e.message).join(', ')}`)
      }

      // 3. Update line item quantity
      const updatedLineItems = cart.lineItems.map((item) =>
        item.id === request.lineItemId
          ? {
              ...item,
              quantity: request.newQuantity,
              totalMonthly: item.unitPriceMonthly * request.newQuantity,
              totalOneTime: item.unitPriceOneTime * request.newQuantity
            }
          : item
      )

      // 4. Recalculate pricing
      const pricingRequest = {
        cartId: cart.id,
        postalCode: cart.postalCode,
        lineItems: updatedLineItems.map((item) => ({
          id: item.id,
          productId: item.productId,
          productFamily: item.productFamily,
          quantity: item.quantity,
          requiredInfrastructure: item.requiredInfrastructure
        }))
      }

      const pricing = await pricingService.calculateCartPricing(pricingRequest)

      // Update line items with calculated pricing
      const lineItemsWithPricing = updatedLineItems.map((item) => {
        const itemPricing = pricing.lineItems.find((p) => p.lineItemId === item.id)
        if (itemPricing) {
          return {
            ...item,
            totalMonthly: itemPricing.totalMonthly,
            totalOneTime: itemPricing.totalOneTime
          }
        }
        return item
      })

      // 5. Persist to store
      const updatedCart: Cart = {
        ...cart,
        lineItems: lineItemsWithPricing,
        pricing,
        updatedAt: new Date().toISOString(),
        expiresAt: CART_CONFIG.AUTO_EXTEND_ON_UPDATE ? createExpirationDate() : cart.expiresAt
      }

      await cartStore.save(updatedCart)

      return updatedCart
    },

    removeLineItem: async (request) => {
      // 1. Validate cart and line item exist
      const cart = await cartStore.findById(request.cartId)
      if (!cart) {
        throw new Error(`Cart not found: ${request.cartId}`)
      }

      const lineItemExists = cart.lineItems.some((item) => item.id === request.lineItemId)
      if (!lineItemExists) {
        throw new Error(`Line item not found: ${request.lineItemId}`)
      }

      // 2. Remove line item
      const updatedLineItems = cart.lineItems.filter((item) => item.id !== request.lineItemId)

      // 3. Recalculate pricing
      let pricing
      if (updatedLineItems.length > 0) {
        const pricingRequest = {
          cartId: cart.id,
          postalCode: cart.postalCode,
          lineItems: updatedLineItems.map((item) => ({
            id: item.id,
            productId: item.productId,
            productFamily: item.productFamily,
            quantity: item.quantity,
            requiredInfrastructure: item.requiredInfrastructure
          }))
        }
        pricing = await pricingService.calculateCartPricing(pricingRequest)
      } else {
        // Empty cart pricing
        pricing = {
          cartId: cart.id,
          lineItems: [],
          subtotalMonthly: 0,
          subtotalOneTime: 0,
          cartDiscounts: [],
          totalCartDiscount: 0,
          totalMonthly: 0,
          totalOneTime: 0,
          grandTotal: 0,
          calculatedAt: new Date().toISOString()
        }
      }

      // 4. If cart becomes empty, set state to 'draft'
      const updatedCart: Cart = {
        ...cart,
        state: updatedLineItems.length === 0 ? 'draft' : cart.state,
        lineItems: updatedLineItems,
        pricing,
        updatedAt: new Date().toISOString(),
        expiresAt: CART_CONFIG.AUTO_EXTEND_ON_UPDATE ? createExpirationDate() : cart.expiresAt
      }

      // 5. Persist to store
      await cartStore.save(updatedCart)

      return updatedCart
    },

    recalculatePricing: async (cartId) => {
      const cart = await cartStore.findById(cartId)
      if (!cart) {
        throw new Error(`Cart not found: ${cartId}`)
      }

      if (cart.lineItems.length === 0) {
        return cart
      }

      const pricingRequest = {
        cartId: cart.id,
        postalCode: cart.postalCode,
        lineItems: cart.lineItems.map((item) => ({
          id: item.id,
          productId: item.productId,
          productFamily: item.productFamily,
          quantity: item.quantity,
          requiredInfrastructure: item.requiredInfrastructure
        }))
      }

      const pricing = await pricingService.calculateCartPricing(pricingRequest)

      const updatedCart: Cart = {
        ...cart,
        pricing,
        updatedAt: new Date().toISOString()
      }

      await cartStore.save(updatedCart)

      return updatedCart
    },

    getCartSummary: async (cartId) => {
      const cart = await cartStore.findById(cartId)
      if (!cart) {
        throw new Error(`Cart not found: ${cartId}`)
      }

      const summary: CartSummary = {
        cartId: cart.id,
        state: cart.state,
        itemCount: cart.lineItems.length,
        monthlyTotal: cart.pricing.totalMonthly,
        oneTimeTotal: cart.pricing.totalOneTime,
        discountTotal: cart.pricing.totalCartDiscount,
        grandTotal: cart.pricing.grandTotal,
        appliedDiscounts: cart.pricing.cartDiscounts.map((d) => ({
          name: d.name,
          amount: d.appliedAmount
        }))
      }

      return summary
    },

    validateCart: async (cartId) => {
      const cart = await cartStore.findById(cartId)
      if (!cart) {
        throw new Error(`Cart not found: ${cartId}`)
      }

      const validationContext = {
        cartId: cart.id,
        postalCode: cart.postalCode,
        eligibility: cart.eligibility,
        lineItems: cart.lineItems.map((item) => ({
          id: item.id,
          productId: item.productId,
          productFamily: item.productFamily,
          quantity: item.quantity,
          requiredInfrastructure: item.requiredInfrastructure
        }))
      }

      return await validationService.validateCart(validationContext)
    },

    clearCart: async (cartId) => {
      const cart = await cartStore.findById(cartId)
      if (!cart) {
        throw new Error(`Cart not found: ${cartId}`)
      }

      const clearedCart: Cart = {
        ...cart,
        state: 'draft',
        lineItems: [],
        pricing: {
          cartId: cart.id,
          lineItems: [],
          subtotalMonthly: 0,
          subtotalOneTime: 0,
          cartDiscounts: [],
          totalCartDiscount: 0,
          totalMonthly: 0,
          totalOneTime: 0,
          grandTotal: 0,
          calculatedAt: new Date().toISOString()
        },
        updatedAt: new Date().toISOString()
      }

      await cartStore.save(clearedCart)

      return clearedCart
    },

    hasProductFamily: async (cartId, family) => {
      const cart = await cartStore.findById(cartId)
      if (!cart) {
        return false
      }

      return cart.lineItems.some((item) => item.productFamily === family)
    },

    getLineItemByFamily: async (cartId, family) => {
      const cart = await cartStore.findById(cartId)
      if (!cart) {
        return null
      }

      return cart.lineItems.find((item) => item.productFamily === family) ?? null
    }
  }
}
