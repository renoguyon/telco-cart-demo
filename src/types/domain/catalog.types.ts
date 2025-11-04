import type { ServiceAvailability } from '../salesforce/eligibility.types.js'
import type {
  InternetAttributes,
  InfrastructureType,
  MobileAttributes,
  ProductFamily
} from '../salesforce/product.types.js'

/**
 * Enriched product with pricing for catalog display
 */
export interface CatalogProduct {
  id: string
  name: string
  productCode: string
  family: ProductFamily
  description?: string

  // Pricing
  monthlyPrice: number
  oneTimeCharge: number

  // Quantity constraints
  minQuantity: number
  maxQuantity: number

  // Attributes (family-specific)
  attributes: InternetAttributes | MobileAttributes

  // Eligibility requirements
  requiredInfrastructure?: InfrastructureType
}

/**
 * Catalog filtering options
 */
export interface CatalogFilterOptions {
  postalCode?: string
  family?: ProductFamily
  eligibility?: ServiceAvailability
}
