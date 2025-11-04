import type { Cart } from '@/types/domain/cart.types.js'

/**
 * CartStore
 *
 * In-memory persistence layer for cart state.
 * Simulates Salesforce Order/Quote storage.
 */
export interface CartStore {
  /**
   * Save or update a cart
   */
  save: (cart: Cart) => Promise<void>

  /**
   * Find cart by ID
   */
  findById: (cartId: string) => Promise<Cart | null>

  /**
   * Delete a cart
   */
  delete: (cartId: string) => Promise<boolean>

  /**
   * Check if cart exists
   */
  exists: (cartId: string) => Promise<boolean>

  /**
   * Get all carts (for testing/admin purposes)
   */
  findAll: () => Promise<Cart[]>

  /**
   * Clear all carts (for testing purposes)
   */
  clear: () => Promise<void>

  /**
   * Find active cart for a session
   * Returns the most recent non-expired cart for the session
   */
  findBySessionId: (sessionId: string) => Promise<Cart | null>

  /**
   * Find all carts for a session (including expired)
   */
  findAllBySessionId: (sessionId: string) => Promise<Cart[]>

  /**
   * Delete expired carts
   * Returns number of carts deleted
   */
  deleteExpired: () => Promise<number>

  /**
   * Check if cart is expired
   */
  isExpired: (cartId: string) => Promise<boolean>
}

/**
 * Create CartStore instance
 */
export const createCartStore = (): CartStore => {
  const carts = new Map<string, Cart>()

  return {
    save: async (cart: Cart) => {
      carts.set(cart.id, cart)
    },

    findById: async (cartId: string) => {
      const cart = carts.get(cartId)
      if (!cart) return null

      // Check if expired
      if (new Date(cart.expiresAt) < new Date()) {
        return null
      }

      return cart
    },

    delete: async (cartId: string) => {
      return carts.delete(cartId)
    },

    exists: async (cartId: string) => {
      const cart = carts.get(cartId)
      if (!cart) return false

      // Check if expired
      if (new Date(cart.expiresAt) < new Date()) {
        return false
      }

      return true
    },

    findAll: async () => {
      return Array.from(carts.values())
    },

    clear: async () => {
      carts.clear()
    },

    findBySessionId: async (sessionId: string) => {
      const now = new Date()
      let mostRecentCart: Cart | null = null

      for (const cart of carts.values()) {
        if (cart.sessionId !== sessionId) continue

        // Skip expired carts
        if (new Date(cart.expiresAt) < now) continue

        // Find most recently updated cart
        if (!mostRecentCart || new Date(cart.updatedAt) > new Date(mostRecentCart.updatedAt)) {
          mostRecentCart = cart
        }
      }

      return mostRecentCart
    },

    findAllBySessionId: async (sessionId: string) => {
      const sessionCarts: Cart[] = []

      for (const cart of carts.values()) {
        if (cart.sessionId === sessionId) {
          sessionCarts.push(cart)
        }
      }

      // Sort by updatedAt descending
      return sessionCarts.sort((a, b) => {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      })
    },

    deleteExpired: async () => {
      const now = new Date()
      let count = 0

      for (const [id, cart] of carts.entries()) {
        if (new Date(cart.expiresAt) < now) {
          carts.delete(id)
          count++
        }
      }

      return count
    },

    isExpired: async (cartId: string) => {
      const cart = carts.get(cartId)
      if (!cart) return true

      return new Date(cart.expiresAt) < new Date()
    }
  }
}
