import type { ServiceAvailability } from '../salesforce/eligibility.types.js'
import type { InfrastructureType, ProductFamily } from '../salesforce/product.types.js'

/**
 * Validation error details
 */
export interface ValidationError {
  code: string
  message: string
  field?: string
}

/**
 * Validation result
 */
export interface ValidationResult {
  isValid: boolean
  errors: ValidationError[]
}

/**
 * Cart line item for validation
 */
export interface CartLineItemForValidation {
  id: string
  productId: string
  productFamily: ProductFamily
  quantity: number
  requiredInfrastructure?: InfrastructureType
}

/**
 * Cart context for validation
 */
export interface CartValidationContext {
  cartId: string
  postalCode: string
  eligibility: ServiceAvailability
  lineItems: CartLineItemForValidation[]
}

/**
 * Product addition validation input
 */
export interface ProductAdditionValidation {
  productId: string
  productFamily: ProductFamily
  quantity: number
  requiredInfrastructure?: InfrastructureType
  currentCart: CartValidationContext
}

/**
 * Quantity update validation input
 */
export interface QuantityUpdateValidation {
  lineItemId: string
  productId: string
  currentQuantity: number
  newQuantity: number
  productFamily: ProductFamily
}

/**
 * Product quantity constraints from catalog
 */
export interface ProductQuantityConstraints {
  productId: string
  minQuantity: number
  maxQuantity: number
}
