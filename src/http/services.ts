/**
 * Service Factory
 *
 * Initializes all services with their dependencies
 * Provides singleton instances for use in HTTP handlers
 */

import { createCartService } from '@/services/cart/CartService.js'
import { createCatalogService } from '@/services/catalog/CatalogService.js'
import { createEligibilityService } from '@/services/eligibility/EligibilityService.js'
import { createPricingService } from '@/services/pricing/PricingService.js'
import { createValidationService } from '@/services/validation/ValidationService.js'
import { createCartStore } from '@/store/CartStore.js'
import { createDiscountStore } from '@/store/DiscountStore.js'
import { createEligibilityStore } from '@/store/EligibilityStore.js'
import { createProductStore } from '@/store/ProductStore.js'
import { createSessionStore } from '@/store/SessionStore.js'

// Initialize stores
export const productStore = createProductStore()
export const eligibilityStore = createEligibilityStore()
export const discountStore = createDiscountStore()
export const sessionStore = createSessionStore()
export const cartStore = createCartStore()

// Initialize services
export const eligibilityService = createEligibilityService(eligibilityStore)
export const catalogService = createCatalogService(productStore, eligibilityService)
export const validationService = createValidationService(productStore)
export const pricingService = createPricingService(productStore, discountStore)
export const cartService = createCartService({
  cartStore,
  eligibilityService,
  catalogService,
  validationService,
  pricingService
})
