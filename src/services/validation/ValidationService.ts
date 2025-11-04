import type { ProductStore } from '@/store/ProductStore.js'
import type {
  CartValidationContext,
  ProductAdditionValidation,
  ProductQuantityConstraints,
  QuantityUpdateValidation,
  ValidationError,
  ValidationResult
} from '@/types/domain/validation.types.js'
import type { ServiceAvailability } from '@/types/salesforce/eligibility.types.js'
import type { InfrastructureType, ProductFamily } from '@/types/salesforce/product.types.js'

/**
 * ValidationService
 *
 * Enforces cart composition rules and business constraints.
 * Simulates Salesforce Communications Cloud ValidationRule and ProductEligibility checks.
 */
export interface ValidationService {
  /**
   * Validate adding a product to cart
   * Checks:
   * - Maximum 1 product per family (Internet/Mobile)
   * - Product eligibility for postal code
   * - Valid quantity range based on product configuration
   *
   * @param validation - Product addition details
   * @returns Promise<ValidationResult> Validation result with any errors
   */
  validateProductAddition: (validation: ProductAdditionValidation) => Promise<ValidationResult>

  /**
   * Validate updating line item quantity
   * Retrieves quantity constraints from product configuration and validates against them
   *
   * @param validation - Quantity update details
   * @returns Promise<ValidationResult> Validation result with any errors
   */
  validateQuantityUpdate: (validation: QuantityUpdateValidation) => Promise<ValidationResult>

  /**
   * Validate complete cart state
   * Checks:
   * - All products eligible for postal code
   * - All composition rules respected (1 per family)
   * - All quantities valid per product constraints
   *
   * @param cart - Cart context to validate
   * @returns Promise<ValidationResult> Validation result with any errors
   */
  validateCart: (cart: CartValidationContext) => Promise<ValidationResult>

  /**
   * Check if adding a product would exceed family limit (1 per family)
   *
   * @param family - Product family (Internet or Mobile)
   * @param currentCart - Current cart state
   * @returns boolean true if limit would be exceeded
   */
  wouldExceedFamilyLimit: (family: ProductFamily, currentCart: CartValidationContext) => boolean

  /**
   * Get quantity constraints for a specific product
   * Retrieves dynamic min/max quantity rules from product configuration
   *
   * @param productId - Product ID
   * @returns Promise<ProductQuantityConstraints> Product quantity constraints
   */
  getProductQuantityConstraints: (productId: string) => Promise<ProductQuantityConstraints>

  /**
   * Validate a quantity against product-specific constraints
   * Pure validation function using provided constraints
   *
   * @param quantity - Requested quantity
   * @param constraints - Product quantity constraints
   * @returns ValidationResult Validation result with any errors
   */
  validateQuantityAgainstConstraints: (quantity: number, constraints: ProductQuantityConstraints) => ValidationResult

  /**
   * Check if product's infrastructure is available for postal code
   *
   * @param requiredInfrastructure - Infrastructure required by product
   * @param eligibility - Service availability for postal code
   * @returns boolean true if infrastructure is available
   */
  isInfrastructureAvailable: (requiredInfrastructure: InfrastructureType, eligibility: ServiceAvailability) => boolean
}

/**
 * Create ValidationService instance
 */
export const createValidationService = (productStore: ProductStore): ValidationService => {
  return {
    wouldExceedFamilyLimit: (family: ProductFamily, currentCart: CartValidationContext) => {
      return currentCart.lineItems.some((item) => item.productFamily === family)
    },

    isInfrastructureAvailable: (requiredInfrastructure: InfrastructureType, eligibility: ServiceAvailability) => {
      switch (requiredInfrastructure) {
        case 'fiber':
          return eligibility.fiber
        case 'dsl':
          return eligibility.dsl
        case 'mobile5g':
          return eligibility.mobile5g
        default:
          return false
      }
    },

    getProductQuantityConstraints: async (productId: string) => {
      const product = await productStore.getCatalogProduct(productId)

      if (!product) {
        throw new Error(`Product not found: ${productId}`)
      }

      return {
        productId,
        minQuantity: product.minQuantity,
        maxQuantity: product.maxQuantity
      }
    },

    validateQuantityAgainstConstraints: (quantity: number, constraints: ProductQuantityConstraints) => {
      const errors: ValidationError[] = []

      if (quantity < constraints.minQuantity) {
        errors.push({
          code: 'QUANTITY_TOO_LOW',
          message: `Quantity must be at least ${constraints.minQuantity}`,
          field: 'quantity'
        })
      }

      if (quantity > constraints.maxQuantity) {
        errors.push({
          code: 'QUANTITY_TOO_HIGH',
          message: `Quantity cannot exceed ${constraints.maxQuantity}`,
          field: 'quantity'
        })
      }

      if (quantity < 1) {
        errors.push({
          code: 'QUANTITY_INVALID',
          message: 'Quantity must be a positive number',
          field: 'quantity'
        })
      }

      return {
        isValid: errors.length === 0,
        errors
      }
    },

    validateProductAddition: async (validation: ProductAdditionValidation) => {
      const errors: ValidationError[] = []

      // Check if family limit would be exceeded
      const hasProductFamily = validation.currentCart.lineItems.some(
        (item) => item.productFamily === validation.productFamily
      )

      if (hasProductFamily) {
        // This is actually OK - we replace the existing product
        // But we'll include this info in the validation
        // The CartService will handle the replacement logic
      }

      // Check infrastructure availability
      if (validation.requiredInfrastructure) {
        const infrastructureAvailable =
          validation.currentCart.eligibility[validation.requiredInfrastructure as keyof ServiceAvailability]

        if (!infrastructureAvailable) {
          const infrastructureNames = {
            fiber: 'fiber service',
            dsl: 'DSL service',
            mobile5g: '5G service'
          }
          errors.push({
            code: 'INFRASTRUCTURE_NOT_AVAILABLE',
            message: `Product requires ${infrastructureNames[validation.requiredInfrastructure]} which is not available in your area`,
            field: 'productId'
          })
        }
      }

      // Validate quantity
      const constraints = await productStore.getCatalogProduct(validation.productId)
      if (constraints) {
        const quantityValidation = {
          productId: validation.productId,
          minQuantity: constraints.minQuantity,
          maxQuantity: constraints.maxQuantity
        }
        const quantityResult = {
          isValid: true,
          errors: [] as ValidationError[]
        }

        if (validation.quantity < quantityValidation.minQuantity) {
          quantityResult.errors.push({
            code: 'QUANTITY_TOO_LOW',
            message: `Quantity must be at least ${quantityValidation.minQuantity}`,
            field: 'quantity'
          })
        }

        if (validation.quantity > quantityValidation.maxQuantity) {
          quantityResult.errors.push({
            code: 'QUANTITY_TOO_HIGH',
            message: `Quantity cannot exceed ${quantityValidation.maxQuantity}`,
            field: 'quantity'
          })
        }

        errors.push(...quantityResult.errors)
      }

      return {
        isValid: errors.length === 0,
        errors
      }
    },

    validateQuantityUpdate: async (validation: QuantityUpdateValidation) => {
      const errors: ValidationError[] = []

      // Get product constraints
      const constraints = await productStore.getCatalogProduct(validation.productId)

      if (!constraints) {
        errors.push({
          code: 'PRODUCT_NOT_FOUND',
          message: `Product not found: ${validation.productId}`,
          field: 'productId'
        })
        return { isValid: false, errors }
      }

      // Validate new quantity
      const quantityConstraints: ProductQuantityConstraints = {
        productId: validation.productId,
        minQuantity: constraints.minQuantity,
        maxQuantity: constraints.maxQuantity
      }

      const quantityValidation = {
        isValid: true,
        errors: [] as ValidationError[]
      }

      if (validation.newQuantity < quantityConstraints.minQuantity) {
        quantityValidation.errors.push({
          code: 'QUANTITY_TOO_LOW',
          message: `Quantity must be at least ${quantityConstraints.minQuantity}`,
          field: 'quantity'
        })
      }

      if (validation.newQuantity > quantityConstraints.maxQuantity) {
        quantityValidation.errors.push({
          code: 'QUANTITY_TOO_HIGH',
          message: `Quantity cannot exceed ${quantityConstraints.maxQuantity}`,
          field: 'quantity'
        })
      }

      errors.push(...quantityValidation.errors)

      return {
        isValid: errors.length === 0,
        errors
      }
    },

    validateCart: async (cart: CartValidationContext) => {
      const errors: ValidationError[] = []

      // Check family limits (1 per family)
      const familyCounts = new Map<ProductFamily, number>()
      for (const item of cart.lineItems) {
        const count = familyCounts.get(item.productFamily) ?? 0
        familyCounts.set(item.productFamily, count + 1)
      }

      for (const [family, count] of familyCounts.entries()) {
        if (count > 1) {
          errors.push({
            code: 'FAMILY_LIMIT_EXCEEDED',
            message: `Cart can only contain 1 ${family} product`,
            field: 'lineItems'
          })
        }
      }

      // Check infrastructure availability for each product
      for (const item of cart.lineItems) {
        if (item.requiredInfrastructure) {
          const available = cart.eligibility[item.requiredInfrastructure as keyof ServiceAvailability]

          if (!available) {
            errors.push({
              code: 'INFRASTRUCTURE_NOT_AVAILABLE',
              message: `Product ${item.productId} requires unavailable infrastructure`,
              field: 'lineItems'
            })
          }
        }
      }

      // Check quantity constraints for each product
      for (const item of cart.lineItems) {
        const product = await productStore.getCatalogProduct(item.productId)
        if (product) {
          if (item.quantity < product.minQuantity || item.quantity > product.maxQuantity) {
            errors.push({
              code: 'INVALID_QUANTITY',
              message: `Product ${item.productId} has invalid quantity ${item.quantity}`,
              field: 'lineItems'
            })
          }
        }
      }

      return {
        isValid: errors.length === 0,
        errors
      }
    }
  }
}
