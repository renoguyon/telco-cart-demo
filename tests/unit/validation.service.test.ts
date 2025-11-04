import { describe, it, expect, beforeEach } from 'vitest'
import { createValidationService } from '@/services/validation/ValidationService.js'
import { createProductStore } from '@/store/ProductStore.js'
import type { ValidationService } from '@/services/validation/ValidationService.js'
import type { CartValidationContext, ProductAdditionValidation } from '@/types/domain/validation.types.js'
import type { ServiceAvailability } from '@/types/salesforce/eligibility.types.js'

describe('ValidationService', () => {
  let validationService: ValidationService

  beforeEach(() => {
    const productStore = createProductStore()
    validationService = createValidationService(productStore)
  })

  describe('isInfrastructureAvailable', () => {
    it('should return true when fiber is available', () => {
      const eligibility: ServiceAvailability = {
        postalCode: 'H3B2G7',
        fiber: true,
        dsl: false,
        mobile5g: false
      }
      expect(validationService.isInfrastructureAvailable('fiber', eligibility)).toBe(true)
    })

    it('should return false when fiber is not available', () => {
      const eligibility: ServiceAvailability = {
        postalCode: 'G1R4P5',
        fiber: false,
        dsl: true,
        mobile5g: false
      }
      expect(validationService.isInfrastructureAvailable('fiber', eligibility)).toBe(false)
    })

    it('should return true when dsl is available', () => {
      const eligibility: ServiceAvailability = {
        postalCode: 'G1R4P5',
        fiber: false,
        dsl: true,
        mobile5g: false
      }
      expect(validationService.isInfrastructureAvailable('dsl', eligibility)).toBe(true)
    })

    it('should return true when mobile5g is available', () => {
      const eligibility: ServiceAvailability = {
        postalCode: 'H3B2G7',
        fiber: true,
        dsl: false,
        mobile5g: true
      }
      expect(validationService.isInfrastructureAvailable('mobile5g', eligibility)).toBe(true)
    })
  })

  describe('wouldExceedFamilyLimit', () => {
    it('should return true when cart already has Internet product', () => {
      const cart: CartValidationContext = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        eligibility: { postalCode: 'H3B2G7', fiber: true, dsl: false, mobile5g: true },
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-001',
            productFamily: 'Internet',
            quantity: 1
          }
        ]
      }

      expect(validationService.wouldExceedFamilyLimit('Internet', cart)).toBe(true)
    })

    it('should return false when cart has no Internet product', () => {
      const cart: CartValidationContext = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        eligibility: { postalCode: 'H3B2G7', fiber: true, dsl: false, mobile5g: true },
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-MOB-001',
            productFamily: 'Mobile',
            quantity: 1
          }
        ]
      }

      expect(validationService.wouldExceedFamilyLimit('Internet', cart)).toBe(false)
    })

    it('should return false for empty cart', () => {
      const cart: CartValidationContext = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        eligibility: { postalCode: 'H3B2G7', fiber: true, dsl: false, mobile5g: true },
        lineItems: []
      }

      expect(validationService.wouldExceedFamilyLimit('Internet', cart)).toBe(false)
    })
  })

  describe('getProductQuantityConstraints', () => {
    it('should return correct constraints for Internet product', async () => {
      const constraints = await validationService.getProductQuantityConstraints('PROD-INT-001')

      expect(constraints.productId).toBe('PROD-INT-001')
      expect(constraints.minQuantity).toBe(1)
      expect(constraints.maxQuantity).toBe(1)
    })

    it('should return correct constraints for Mobile product', async () => {
      const constraints = await validationService.getProductQuantityConstraints('PROD-MOB-001')

      expect(constraints.productId).toBe('PROD-MOB-001')
      expect(constraints.minQuantity).toBe(1)
      expect(constraints.maxQuantity).toBe(10)
    })

    it('should throw error for non-existent product', async () => {
      await expect(
        validationService.getProductQuantityConstraints('NON-EXISTENT')
      ).rejects.toThrow('Product not found')
    })
  })

  describe('validateQuantityAgainstConstraints', () => {
    it('should validate quantity within constraints', () => {
      const constraints = {
        productId: 'PROD-MOB-001',
        minQuantity: 1,
        maxQuantity: 10
      }

      const result = validationService.validateQuantityAgainstConstraints(5, constraints)

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should reject quantity below minimum', () => {
      const constraints = {
        productId: 'PROD-INT-001',
        minQuantity: 1,
        maxQuantity: 1
      }

      const result = validationService.validateQuantityAgainstConstraints(0, constraints)

      expect(result.isValid).toBe(false)
      expect(result.errors).toHaveLength(2) // TOO_LOW and INVALID (< 1)
      expect(result.errors[0].code).toBe('QUANTITY_TOO_LOW')
    })

    it('should reject quantity above maximum', () => {
      const constraints = {
        productId: 'PROD-MOB-001',
        minQuantity: 1,
        maxQuantity: 10
      }

      const result = validationService.validateQuantityAgainstConstraints(15, constraints)

      expect(result.isValid).toBe(false)
      expect(result.errors).toHaveLength(1)
      expect(result.errors[0].code).toBe('QUANTITY_TOO_HIGH')
    })

    it('should reject negative quantity', () => {
      const constraints = {
        productId: 'PROD-INT-001',
        minQuantity: 1,
        maxQuantity: 1
      }

      const result = validationService.validateQuantityAgainstConstraints(-1, constraints)

      expect(result.isValid).toBe(false)
      expect(result.errors.some((e) => e.code === 'QUANTITY_INVALID')).toBe(true)
    })
  })

  describe('validateProductAddition', () => {
    it('should allow adding product with available infrastructure', async () => {
      const validation: ProductAdditionValidation = {
        productId: 'PROD-INT-001',
        productFamily: 'Internet',
        quantity: 1,
        requiredInfrastructure: 'fiber',
        currentCart: {
          cartId: 'CART-123',
          postalCode: 'H3B2G7',
          eligibility: { postalCode: 'H3B2G7', fiber: true, dsl: false, mobile5g: true },
          lineItems: []
        }
      }

      const result = await validationService.validateProductAddition(validation)

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should reject product with unavailable infrastructure', async () => {
      const validation: ProductAdditionValidation = {
        productId: 'PROD-INT-001',
        productFamily: 'Internet',
        quantity: 1,
        requiredInfrastructure: 'fiber',
        currentCart: {
          cartId: 'CART-123',
          postalCode: 'G1R4P5',
          eligibility: { postalCode: 'G1R4P5', fiber: false, dsl: true, mobile5g: false },
          lineItems: []
        }
      }

      const result = await validationService.validateProductAddition(validation)

      expect(result.isValid).toBe(false)
      expect(result.errors).toHaveLength(1)
      expect(result.errors[0].code).toBe('INFRASTRUCTURE_NOT_AVAILABLE')
    })

    it('should reject product with quantity below minimum', async () => {
      const validation: ProductAdditionValidation = {
        productId: 'PROD-INT-001',
        productFamily: 'Internet',
        quantity: 0,
        requiredInfrastructure: 'fiber',
        currentCart: {
          cartId: 'CART-123',
          postalCode: 'H3B2G7',
          eligibility: { postalCode: 'H3B2G7', fiber: true, dsl: false, mobile5g: true },
          lineItems: []
        }
      }

      const result = await validationService.validateProductAddition(validation)

      expect(result.isValid).toBe(false)
      expect(result.errors.some((e) => e.code === 'QUANTITY_TOO_LOW')).toBe(true)
    })

    it('should reject product with quantity above maximum', async () => {
      const validation: ProductAdditionValidation = {
        productId: 'PROD-MOB-001',
        productFamily: 'Mobile',
        quantity: 15,
        currentCart: {
          cartId: 'CART-123',
          postalCode: 'H3B2G7',
          eligibility: { postalCode: 'H3B2G7', fiber: true, dsl: false, mobile5g: true },
          lineItems: []
        }
      }

      const result = await validationService.validateProductAddition(validation)

      expect(result.isValid).toBe(false)
      expect(result.errors.some((e) => e.code === 'QUANTITY_TOO_HIGH')).toBe(true)
    })

    it('should allow product without infrastructure requirement', async () => {
      const validation: ProductAdditionValidation = {
        productId: 'PROD-MOB-001',
        productFamily: 'Mobile',
        quantity: 2,
        currentCart: {
          cartId: 'CART-123',
          postalCode: 'A1A1A1',
          eligibility: { postalCode: 'A1A1A1', fiber: false, dsl: false, mobile5g: false },
          lineItems: []
        }
      }

      const result = await validationService.validateProductAddition(validation)

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })
  })

  describe('validateQuantityUpdate', () => {
    it('should allow valid quantity update', async () => {
      const validation = {
        lineItemId: 'LINE-1',
        productId: 'PROD-MOB-001',
        currentQuantity: 2,
        newQuantity: 5,
        productFamily: 'Mobile' as const
      }

      const result = await validationService.validateQuantityUpdate(validation)

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should reject quantity below minimum', async () => {
      const validation = {
        lineItemId: 'LINE-1',
        productId: 'PROD-INT-001',
        currentQuantity: 1,
        newQuantity: 0,
        productFamily: 'Internet' as const
      }

      const result = await validationService.validateQuantityUpdate(validation)

      expect(result.isValid).toBe(false)
      expect(result.errors.some((e) => e.code === 'QUANTITY_TOO_LOW')).toBe(true)
    })

    it('should reject quantity above maximum', async () => {
      const validation = {
        lineItemId: 'LINE-1',
        productId: 'PROD-MOB-001',
        currentQuantity: 5,
        newQuantity: 15,
        productFamily: 'Mobile' as const
      }

      const result = await validationService.validateQuantityUpdate(validation)

      expect(result.isValid).toBe(false)
      expect(result.errors.some((e) => e.code === 'QUANTITY_TOO_HIGH')).toBe(true)
    })

    it('should return error for non-existent product', async () => {
      const validation = {
        lineItemId: 'LINE-1',
        productId: 'NON-EXISTENT',
        currentQuantity: 1,
        newQuantity: 2,
        productFamily: 'Mobile' as const
      }

      const result = await validationService.validateQuantityUpdate(validation)

      expect(result.isValid).toBe(false)
      expect(result.errors[0].code).toBe('PRODUCT_NOT_FOUND')
    })
  })

  describe('validateCart', () => {
    it('should validate cart with valid single product', async () => {
      const cart: CartValidationContext = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        eligibility: { postalCode: 'H3B2G7', fiber: true, dsl: false, mobile5g: true },
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-001',
            productFamily: 'Internet',
            quantity: 1,
            requiredInfrastructure: 'fiber'
          }
        ]
      }

      const result = await validationService.validateCart(cart)

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should validate cart with Internet + Mobile bundle', async () => {
      const cart: CartValidationContext = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        eligibility: { postalCode: 'H3B2G7', fiber: true, dsl: false, mobile5g: true },
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-001',
            productFamily: 'Internet',
            quantity: 1,
            requiredInfrastructure: 'fiber'
          },
          {
            id: 'LINE-2',
            productId: 'PROD-MOB-003',
            productFamily: 'Mobile',
            quantity: 2,
            requiredInfrastructure: 'mobile5g'
          }
        ]
      }

      const result = await validationService.validateCart(cart)

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should reject cart with multiple products from same family', async () => {
      const cart: CartValidationContext = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        eligibility: { postalCode: 'H3B2G7', fiber: true, dsl: false, mobile5g: true },
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-001',
            productFamily: 'Internet',
            quantity: 1,
            requiredInfrastructure: 'fiber'
          },
          {
            id: 'LINE-2',
            productId: 'PROD-INT-002',
            productFamily: 'Internet',
            quantity: 1,
            requiredInfrastructure: 'fiber'
          }
        ]
      }

      const result = await validationService.validateCart(cart)

      expect(result.isValid).toBe(false)
      expect(result.errors.some((e) => e.code === 'FAMILY_LIMIT_EXCEEDED')).toBe(true)
    })

    it('should reject cart with product requiring unavailable infrastructure', async () => {
      const cart: CartValidationContext = {
        cartId: 'CART-123',
        postalCode: 'G1R4P5',
        eligibility: { postalCode: 'G1R4P5', fiber: false, dsl: true, mobile5g: false },
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-INT-001',
            productFamily: 'Internet',
            quantity: 1,
            requiredInfrastructure: 'fiber'
          }
        ]
      }

      const result = await validationService.validateCart(cart)

      expect(result.isValid).toBe(false)
      expect(result.errors.some((e) => e.code === 'INFRASTRUCTURE_NOT_AVAILABLE')).toBe(true)
    })

    it('should reject cart with invalid quantity', async () => {
      const cart: CartValidationContext = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        eligibility: { postalCode: 'H3B2G7', fiber: true, dsl: false, mobile5g: true },
        lineItems: [
          {
            id: 'LINE-1',
            productId: 'PROD-MOB-001',
            productFamily: 'Mobile',
            quantity: 15 // max is 10
          }
        ]
      }

      const result = await validationService.validateCart(cart)

      expect(result.isValid).toBe(false)
      expect(result.errors.some((e) => e.code === 'INVALID_QUANTITY')).toBe(true)
    })

    it('should validate empty cart', async () => {
      const cart: CartValidationContext = {
        cartId: 'CART-123',
        postalCode: 'H3B2G7',
        eligibility: { postalCode: 'H3B2G7', fiber: true, dsl: false, mobile5g: true },
        lineItems: []
      }

      const result = await validationService.validateCart(cart)

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })
  })
})
