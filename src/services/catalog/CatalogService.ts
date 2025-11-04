import type { EligibilityService } from '@/services/eligibility/EligibilityService.js'
import type { ProductStore } from '@/store/ProductStore.js'
import type { CatalogFilterOptions, CatalogProduct } from '@/types/domain/catalog.types.js'
import type { ServiceAvailability } from '@/types/salesforce/eligibility.types.js'
import type { InfrastructureType, ProductFamily } from '@/types/salesforce/product.types.js'

/**
 * CatalogService
 *
 * Manages product catalog operations with eligibility-based filtering.
 * Simulates Salesforce Communications Cloud Product2 and PricebookEntry queries.
 */
export interface CatalogService {
  /**
   * Get all products filtered by eligibility and optional family
   *
   * @param options - Filtering options (postal code, family, eligibility)
   * @returns Promise<CatalogProduct[]> Array of eligible products with pricing
   */
  getProducts: (options: CatalogFilterOptions) => Promise<CatalogProduct[]>

  /**
   * Get a single product by ID with pricing
   *
   * @param productId - Salesforce Product2 Id
   * @returns Promise<CatalogProduct | null> Product with pricing or null if not found
   */
  getProductById: (productId: string) => Promise<CatalogProduct | null>

  /**
   * Get products by family (Internet or Mobile)
   *
   * @param family - Product family
   * @param eligibility - Optional eligibility filter
   * @returns Promise<CatalogProduct[]> Products in the specified family
   */
  getProductsByFamily: (family: ProductFamily, eligibility?: ServiceAvailability) => Promise<CatalogProduct[]>

  /**
   * Check if a product is eligible for a postal code
   *
   * @param productId - Product ID to check
   * @param postalCode - Postal code for eligibility check
   * @returns Promise<boolean> true if product is available in this area
   */
  isProductEligible: (productId: string, postalCode: string) => Promise<boolean>

  /**
   * Get product's required infrastructure type
   *
   * @param productId - Product ID
   * @returns Promise<InfrastructureType | null> Required infrastructure or null for products without requirements
   */
  getProductInfrastructureRequirement: (productId: string) => Promise<InfrastructureType | null>
}

/**
 * Create CatalogService instance
 */
export const createCatalogService = (
  productStore: ProductStore,
  eligibilityService: EligibilityService
): CatalogService => {
  /**
   * Filter products based on eligibility
   */
  const filterByEligibility = (products: CatalogProduct[], eligibility: ServiceAvailability): CatalogProduct[] => {
    return products.filter((product) => {
      // If product has no infrastructure requirement, it's always eligible
      if (!product.requiredInfrastructure) {
        return true
      }

      // Check if required infrastructure is available
      switch (product.requiredInfrastructure) {
        case 'fiber':
          return eligibility.fiber
        case 'dsl':
          return eligibility.dsl
        case 'mobile5g':
          return eligibility.mobile5g
        default:
          return false
      }
    })
  }

  return {
    getProducts: async (options: CatalogFilterOptions) => {
      let products = await productStore.getAllCatalogProducts()

      // Filter by family if specified
      if (options.family) {
        products = products.filter((p) => p.family === options.family)
      }

      // Filter by eligibility if specified
      if (options.eligibility) {
        products = filterByEligibility(products, options.eligibility)
      }

      // If postal code provided but no eligibility, check eligibility
      if (options.postalCode && !options.eligibility) {
        const eligibilityResult = await eligibilityService.checkEligibility(options.postalCode)
        products = filterByEligibility(products, eligibilityResult.eligibility)
      }

      return products
    },

    getProductById: async (productId: string) => {
      return await productStore.getCatalogProduct(productId)
    },

    getProductsByFamily: async (family: ProductFamily, eligibility?: ServiceAvailability) => {
      let products = await productStore.getAllCatalogProducts()

      // Filter by family
      products = products.filter((p) => p.family === family)

      // Filter by eligibility if provided
      if (eligibility) {
        products = filterByEligibility(products, eligibility)
      }

      return products
    },

    isProductEligible: async (productId: string, postalCode: string) => {
      const product = await productStore.getCatalogProduct(productId)
      if (!product) return false

      // If product has no infrastructure requirement, it's always eligible
      if (!product.requiredInfrastructure) {
        return true
      }

      // Check if required infrastructure is available for the postal code
      return await eligibilityService.isInfrastructureAvailable(postalCode, product.requiredInfrastructure)
    },

    getProductInfrastructureRequirement: async (productId: string) => {
      const product = await productStore.getCatalogProduct(productId)
      return product?.requiredInfrastructure ?? null
    }
  }
}
