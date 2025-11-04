import type { ProductFamily } from '../salesforce/product.types.js'

/**
 * Check eligibility request (API body)
 */
export interface CheckEligibilityRequestBody {
  postalCode: string
}

/**
 * Get catalog query params (API query)
 */
export interface GetCatalogQuery {
  family?: ProductFamily // Optional filter
}

/**
 * Initialize cart request (API body)
 */
export interface InitializeCartRequestBody {
  postalCode: string
}

/**
 * Add to cart request (API body)
 */
export interface AddToCartRequestBody {
  productId: string
  quantity?: number // Default: 1
}

/**
 * Update line item quantity request (API body)
 */
export interface UpdateLineItemQuantityRequestBody {
  quantity: number
}
