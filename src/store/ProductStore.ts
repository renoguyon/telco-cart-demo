import productsData from '../data/products.json' with { type: 'json' }

import type { CatalogProduct } from '@/types/domain/catalog.types.js'
import type {
  InfrastructureType,
  InternetAttributes,
  MobileAttributes,
  PricebookEntry,
  Product2,
  ProductFamily
} from '@/types/salesforce/product.types.js'

/**
 * ProductStore
 *
 * In-memory storage for product catalog and pricing.
 * Loads data from products.json fixture.
 */
export interface ProductStore {
  /**
   * Get all products
   */
  getAllProducts: () => Promise<Product2[]>

  /**
   * Get product by ID
   */
  getProductById: (productId: string) => Promise<Product2 | null>

  /**
   * Get products by family
   */
  getProductsByFamily: (family: ProductFamily) => Promise<Product2[]>

  /**
   * Get pricebook entry for product
   */
  getPricebookEntry: (productId: string) => Promise<PricebookEntry | null>

  /**
   * Get all pricebook entries
   */
  getAllPricebookEntries: () => Promise<PricebookEntry[]>

  /**
   * Get enriched catalog product (product + pricing)
   */
  getCatalogProduct: (productId: string) => Promise<CatalogProduct | null>

  /**
   * Get all catalog products (products + pricing)
   */
  getAllCatalogProducts: () => Promise<CatalogProduct[]>
}

/**
 * Create ProductStore instance
 */
export const createProductStore = (): ProductStore => {
  const products: Product2[] = productsData.products as Product2[]
  const pricebook: PricebookEntry[] = productsData.pricebook as PricebookEntry[]

  // Helper function to enrich product with pricing
  const enrichProduct = (product: Product2): CatalogProduct | null => {
    const priceEntry = pricebook.find((entry) => entry.Product2Id === product.Id)
    if (!priceEntry) return null

    const attributes = product.vlocity_cmt__JSONAttribute__c

    // Determine required infrastructure from attributes
    let requiredInfrastructure: InfrastructureType | undefined
    if (product.Family === 'Internet') {
      const internetAttrs = attributes as InternetAttributes
      requiredInfrastructure = internetAttrs.technology
    } else if (product.Family === 'Mobile') {
      const mobileAttrs = attributes as MobileAttributes
      // 5G mobile plans require 5G network
      if (mobileAttrs.networkType === '5G') {
        requiredInfrastructure = 'mobile5g'
      }
    }

    return {
      id: product.Id,
      name: product.Name,
      productCode: product.ProductCode,
      family: product.Family,
      description: product.Description,
      monthlyPrice: priceEntry.vlocity_cmt__RecurringCharge__c,
      oneTimeCharge: priceEntry.vlocity_cmt__OneTimeCharge__c,
      minQuantity: product.vlocity_cmt__MinQuantity__c ?? 1,
      maxQuantity: product.vlocity_cmt__MaxQuantity__c ?? 1,
      attributes: attributes!,
      requiredInfrastructure
    }
  }

  return {
    getAllProducts: async () => {
      return products.filter((p) => p.IsActive)
    },

    getProductById: async (productId: string) => {
      const product = products.find((p) => p.Id === productId && p.IsActive)
      return product ?? null
    },

    getProductsByFamily: async (family: ProductFamily) => {
      return products.filter((p) => p.Family === family && p.IsActive)
    },

    getPricebookEntry: async (productId: string) => {
      const entry = pricebook.find((e) => e.Product2Id === productId && e.IsActive)
      return entry ?? null
    },

    getAllPricebookEntries: async () => {
      return pricebook.filter((e) => e.IsActive)
    },

    getCatalogProduct: async (productId: string) => {
      const product = products.find((p) => p.Id === productId && p.IsActive)
      if (!product) return null
      return enrichProduct(product)
    },

    getAllCatalogProducts: async () => {
      return products
        .filter((p) => p.IsActive)
        .map(enrichProduct)
        .filter((p): p is CatalogProduct => p !== null)
    }
  }
}
