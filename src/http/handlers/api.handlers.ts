import { badRequestError, createRouteGroup, defineRoute, notFoundError } from 'dotpress'

import { sessionMiddleware } from '@/http/middleware/session.middleware.js'
import { cartService, cartStore, catalogService, eligibilityService, sessionStore } from '@/http/services.js'

// ============================================================================
// Route Group: Protected routes with session middleware
// ============================================================================

const protectedRoutes = createRouteGroup('/api/v1', [sessionMiddleware])

// ============================================================================
// Public Routes (no session required)
// ============================================================================

/**
 * POST /api/v1/sessions
 * Create a new session with postal code eligibility check
 * PUBLIC - No session required
 */
defineRoute({
  path: '/api/v1/sessions',
  method: 'post',
  schema: (z) => ({
    body: z.object({
      postalCode: z.string().regex(/^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i, 'Invalid Canadian postal code format')
    })
  }),
  handler: async ({ req }) => {
    const { postalCode } = req.body

    // Check eligibility for postal code
    const eligibilityResult = await eligibilityService.checkEligibility(postalCode)

    // Create session with eligibility data
    const session = await sessionStore.create({
      postalCode: eligibilityResult.postalCode,
      eligibility: eligibilityResult.eligibility
    })

    return {
      sessionId: session.id,
      postalCode: session.postalCode,
      eligibility: session.eligibility,
      expiresAt: session.expiresAt
    }
  }
})

// ============================================================================
// Protected Routes (require session)
// ============================================================================

/**
 * GET /api/v1/catalog/products
 * Get all products filtered by session eligibility
 * Requires session with eligibility data
 */
protectedRoutes.defineRoute({
  path: '/catalog/products',
  method: 'get',
  schema: (z) => ({
    query: z.object({
      family: z.enum(['Internet', 'Mobile']).optional()
    })
  }),
  handler: async ({ req }) => {
    const { family } = req.query

    // Get session to access eligibility
    const session = await sessionStore.findById(req.sessionId)
    if (!session) {
      return badRequestError('Session not found')
    }

    // Get products filtered by session eligibility
    const products = await catalogService.getProducts({
      eligibility: session.eligibility,
      family
    })

    return { products }
  }
})

/**
 * GET /api/v1/catalog/products/:productId
 * Get a single product by ID
 * PUBLIC - No session required
 */
defineRoute({
  path: '/api/v1/catalog/products/:productId',
  method: 'get',
  schema: (z) => ({
    params: z.object({
      productId: z.string().min(1)
    })
  }),
  handler: async ({ req }) => {
    const { productId } = req.params

    const product = await catalogService.getProductById(productId)
    if (!product) {
      return notFoundError(`Product not found: ${productId}`)
    }

    return { product }
  }
})

// ============================================================================
// Protected Routes (require session)
// ============================================================================

/**
 * POST /api/v1/cart/initialize
 * Initialize a new cart for the session
 * Uses postal code from session
 */
protectedRoutes.defineRoute({
  path: '/cart/initialize',
  method: 'post',
  handler: async ({ req }) => {
    const sessionId = req.sessionId

    // Get session to access postal code
    const session = await sessionStore.findById(sessionId)
    if (!session) {
      return badRequestError('Session not found')
    }

    const cart = await cartService.initializeCart({
      sessionId,
      postalCode: session.postalCode
    })

    return { cart }
  }
})

/**
 * GET /api/v1/cart
 * Get current cart for session
 */
protectedRoutes.defineRoute({
  path: '/cart',
  method: 'get',
  handler: async ({ req }) => {
    const sessionId = req.sessionId

    const cart = await cartStore.findBySessionId(sessionId)
    if (!cart) {
      return notFoundError('No active cart found for this session')
    }

    return { cart }
  }
})

/**
 * POST /api/v1/cart/items
 * Add product to cart
 */
protectedRoutes.defineRoute({
  path: '/cart/items',
  method: 'post',
  schema: (z) => ({
    body: z.object({
      productId: z.string().min(1, 'Product ID is required'),
      quantity: z.number().int().positive().optional().default(1)
    })
  }),
  handler: async ({ req }) => {
    const { productId, quantity = 1 } = req.body
    const sessionId = req.sessionId

    // Get cart for session
    const cart = await cartStore.findBySessionId(sessionId)
    if (!cart) {
      return badRequestError('No active cart. Please initialize a cart first.')
    }

    try {
      const updatedCart = await cartService.addToCart({
        cartId: cart.id,
        productId,
        quantity
      })

      return { cart: updatedCart }
    } catch (error) {
      // Handle eligibility and validation errors as 400
      if (error instanceof Error) {
        if (error.message.includes('not eligible') || error.message.includes('not found')) {
          return badRequestError(error.message)
        }
      }
      // Re-throw unexpected errors for 500 handling
      throw error
    }
  }
})

/**
 * PUT /api/v1/cart/items/:lineItemId/quantity
 * Update line item quantity
 */
protectedRoutes.defineRoute({
  path: '/cart/items/:lineItemId/quantity',
  method: 'put',
  schema: (z) => ({
    params: z.object({
      lineItemId: z.string().min(1)
    }),
    body: z.object({
      quantity: z.number().int().positive('Quantity must be a positive integer')
    })
  }),
  handler: async ({ req }) => {
    const { lineItemId } = req.params
    const { quantity } = req.body
    const sessionId = req.sessionId

    // Get cart for session
    const cart = await cartStore.findBySessionId(sessionId)
    if (!cart) {
      return badRequestError('No active cart found')
    }

    try {
      const updatedCart = await cartService.updateLineItemQuantity({
        cartId: cart.id,
        lineItemId,
        newQuantity: quantity
      })

      return { cart: updatedCart }
    } catch (error) {
      // Handle validation errors as 400
      if (
        error instanceof Error &&
        (error.message.includes('not found') || error.message.includes('exceeds maximum'))
      ) {
        return badRequestError(error.message)
      }
      // Re-throw unexpected errors for 500 handling
      throw error
    }
  }
})

/**
 * DELETE /api/v1/cart/items/:lineItemId
 * Remove line item from cart
 */
protectedRoutes.defineRoute({
  path: '/cart/items/:lineItemId',
  method: 'delete',
  schema: (z) => ({
    params: z.object({
      lineItemId: z.string().min(1)
    })
  }),
  handler: async ({ req }) => {
    const { lineItemId } = req.params
    const sessionId = req.sessionId

    // Get cart for session
    const cart = await cartStore.findBySessionId(sessionId)
    if (!cart) {
      return badRequestError('No active cart found')
    }

    try {
      const updatedCart = await cartService.removeLineItem({
        cartId: cart.id,
        lineItemId
      })

      return { cart: updatedCart }
    } catch (error) {
      // Handle validation errors as 400
      if (error instanceof Error && error.message.includes('not found')) {
        return badRequestError(error.message)
      }
      // Re-throw unexpected errors for 500 handling
      throw error
    }
  }
})

/**
 * GET /api/v1/cart/summary
 * Get cart summary (pricing only)
 */
protectedRoutes.defineRoute({
  path: '/cart/summary',
  method: 'get',
  handler: async ({ req }) => {
    const sessionId = req.sessionId

    const cart = await cartStore.findBySessionId(sessionId)
    if (!cart) {
      return notFoundError('No active cart found')
    }

    return {
      cartId: cart.id,
      pricing: cart.pricing,
      itemCount: cart.lineItems.length
    }
  }
})

/**
 * POST /api/v1/cart/validate
 * Validate cart state
 */
protectedRoutes.defineRoute({
  path: '/cart/validate',
  method: 'post',
  handler: async ({ req }) => {
    const sessionId = req.sessionId

    const cart = await cartStore.findBySessionId(sessionId)
    if (!cart) {
      return badRequestError('No active cart found')
    }

    const validationResult = await cartService.validateCart(cart.id)

    return {
      isValid: validationResult.isValid,
      errors: validationResult.errors
    }
  }
})

/**
 * DELETE /api/v1/cart
 * Clear/delete cart
 */
protectedRoutes.defineRoute({
  path: '/cart',
  method: 'delete',
  handler: async ({ req }) => {
    const sessionId = req.sessionId

    const cart = await cartStore.findBySessionId(sessionId)
    if (!cart) {
      return notFoundError('No active cart found')
    }

    await cartService.clearCart(cart.id)

    return { success: true, message: 'Cart cleared successfully' }
  }
})
