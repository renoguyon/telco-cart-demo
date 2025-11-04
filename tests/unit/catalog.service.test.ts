import { describe, it, expect, beforeEach } from 'vitest'
import { createCatalogService } from '@/services/catalog/CatalogService.js'
import { createEligibilityService } from '@/services/eligibility/EligibilityService.js'
import { createEligibilityStore } from '@/store/EligibilityStore.js'
import { createProductStore } from '@/store/ProductStore.js'
import type { CatalogService } from '@/services/catalog/CatalogService.js'
import type { ServiceAvailability } from '@/types/salesforce/eligibility.types.js'

describe('CatalogService', () => {
  let catalogService: CatalogService

  beforeEach(() => {
    const productStore = createProductStore()
    const eligibilityStore = createEligibilityStore()
    const eligibilityService = createEligibilityService(eligibilityStore)
    catalogService = createCatalogService(productStore, eligibilityService)
  })

  describe('getProducts', () => {
    it('should return all products without filters', async () => {
      const products = await catalogService.getProducts({})
      expect(products.length).toBeGreaterThan(0)
      expect(products.length).toBe(9) // 5 Internet + 4 Mobile
    })

    it('should filter products by family - Internet', async () => {
      const products = await catalogService.getProducts({ family: 'Internet' })
      expect(products.length).toBe(5)
      expect(products.every((p) => p.family === 'Internet')).toBe(true)
    })

    it('should filter products by family - Mobile', async () => {
      const products = await catalogService.getProducts({ family: 'Mobile' })
      expect(products.length).toBe(4)
      expect(products.every((p) => p.family === 'Mobile')).toBe(true)
    })

    it('should filter products by eligibility - fiber only', async () => {
      const eligibility: ServiceAvailability = {
        postalCode: 'H3B2G7',
        fiber: true,
        dsl: false,
        mobile5g: false
      }

      const products = await catalogService.getProducts({ eligibility })

      // Should include fiber internet products + 4G mobile (which have no infrastructure requirement)
      expect(products.length).toBe(5) // 3 fiber plans + 2 4G mobile plans
      const internetProducts = products.filter((p) => p.family === 'Internet')
      const mobileProducts = products.filter((p) => p.family === 'Mobile')
      expect(internetProducts.length).toBe(3)
      expect(mobileProducts.length).toBe(2)
    })

    it('should filter products by eligibility - dsl only', async () => {
      const eligibility: ServiceAvailability = {
        postalCode: 'G1R4P5',
        fiber: false,
        dsl: true,
        mobile5g: false
      }

      const products = await catalogService.getProducts({ eligibility })

      // Should include DSL internet products + 4G mobile (which have no infrastructure requirement)
      expect(products.length).toBe(4) // 2 DSL plans + 2 4G mobile plans
      const internetProducts = products.filter((p) => p.family === 'Internet')
      const mobileProducts = products.filter((p) => p.family === 'Mobile')
      expect(internetProducts.length).toBe(2)
      expect(mobileProducts.length).toBe(2)
    })

    it('should filter products by eligibility - 5G only', async () => {
      const eligibility: ServiceAvailability = {
        postalCode: 'S7K1J5',
        fiber: false,
        dsl: false,
        mobile5g: true
      }

      const products = await catalogService.getProducts({ eligibility })

      // Should only include mobile products with 5G requirement
      expect(products.length).toBe(4) // All mobile plans (2 4G + 2 5G)
      expect(products.every((p) => p.family === 'Mobile')).toBe(true)
    })

    it('should filter by postal code and resolve eligibility automatically', async () => {
      const products = await catalogService.getProducts({ postalCode: 'H3B2G7' })

      // H3B2G7 has fiber + 5G, so should include fiber internet and 5G mobile
      const internetProducts = products.filter((p) => p.family === 'Internet')
      const mobileProducts = products.filter((p) => p.family === 'Mobile')

      expect(internetProducts.length).toBe(3) // 3 fiber plans
      expect(mobileProducts.length).toBe(4) // all mobile plans
    })

    it('should filter by family and eligibility together', async () => {
      const eligibility: ServiceAvailability = {
        postalCode: 'H3B2G7',
        fiber: true,
        dsl: false,
        mobile5g: true
      }

      const products = await catalogService.getProducts({
        family: 'Internet',
        eligibility
      })

      expect(products.length).toBe(3) // Only fiber internet plans
      expect(products.every((p) => p.family === 'Internet')).toBe(true)
    })

    it('should return only 4G mobile products for postal code with no services', async () => {
      const products = await catalogService.getProducts({ postalCode: 'A1A1A1' })
      // Should include 4G mobile plans that have no infrastructure requirement
      expect(products.length).toBe(2) // 2 4G mobile plans
      expect(products.every((p) => p.family === 'Mobile')).toBe(true)
    })
  })

  describe('getProductById', () => {
    it('should return product by ID', async () => {
      const product = await catalogService.getProductById('PROD-INT-001')

      expect(product).not.toBeNull()
      expect(product?.id).toBe('PROD-INT-001')
      expect(product?.name).toBe('Fiber 100 Internet')
      expect(product?.family).toBe('Internet')
    })

    it('should return null for non-existent product ID', async () => {
      const product = await catalogService.getProductById('NON-EXISTENT')
      expect(product).toBeNull()
    })

    it('should return product with pricing information', async () => {
      const product = await catalogService.getProductById('PROD-INT-001')

      expect(product?.monthlyPrice).toBe(49.99)
      expect(product?.oneTimeCharge).toBe(50.0)
    })

    it('should return product with attributes', async () => {
      const product = await catalogService.getProductById('PROD-INT-001')

      expect(product?.attributes).toBeDefined()
      expect((product?.attributes as any).downloadSpeedMbps).toBe(100)
    })
  })

  describe('getProductsByFamily', () => {
    it('should return all Internet products without eligibility', async () => {
      const products = await catalogService.getProductsByFamily('Internet')

      expect(products.length).toBe(5) // 3 fiber + 2 DSL
      expect(products.every((p) => p.family === 'Internet')).toBe(true)
    })

    it('should return all Mobile products without eligibility', async () => {
      const products = await catalogService.getProductsByFamily('Mobile')

      expect(products.length).toBe(4)
      expect(products.every((p) => p.family === 'Mobile')).toBe(true)
    })

    it('should filter Internet products by fiber eligibility', async () => {
      const eligibility: ServiceAvailability = {
        postalCode: 'H3B2G7',
        fiber: true,
        dsl: false,
        mobile5g: false
      }

      const products = await catalogService.getProductsByFamily('Internet', eligibility)

      expect(products.length).toBe(3) // Only fiber plans
      expect(products.every((p) => p.requiredInfrastructure === 'fiber')).toBe(true)
    })

    it('should filter Internet products by DSL eligibility', async () => {
      const eligibility: ServiceAvailability = {
        postalCode: 'G1R4P5',
        fiber: false,
        dsl: true,
        mobile5g: false
      }

      const products = await catalogService.getProductsByFamily('Internet', eligibility)

      expect(products.length).toBe(2) // Only DSL plans
      expect(products.every((p) => p.requiredInfrastructure === 'dsl')).toBe(true)
    })
  })

  describe('isProductEligible', () => {
    it('should return true for fiber product in fiber area', async () => {
      const eligible = await catalogService.isProductEligible('PROD-INT-001', 'H3B2G7')
      expect(eligible).toBe(true)
    })

    it('should return false for fiber product in DSL-only area', async () => {
      const eligible = await catalogService.isProductEligible('PROD-INT-001', 'G1R4P5')
      expect(eligible).toBe(false)
    })

    it('should return true for DSL product in DSL area', async () => {
      const eligible = await catalogService.isProductEligible('PROD-INT-004', 'G1R4P5')
      expect(eligible).toBe(true)
    })

    it('should return false for DSL product in fiber-only area', async () => {
      const eligible = await catalogService.isProductEligible('PROD-INT-004', 'H3B2G7')
      expect(eligible).toBe(false)
    })

    it('should return true for 5G mobile product in 5G area', async () => {
      const eligible = await catalogService.isProductEligible('PROD-MOB-003', 'H3B2G7')
      expect(eligible).toBe(true)
    })

    it('should return false for 5G mobile product in non-5G area', async () => {
      const eligible = await catalogService.isProductEligible('PROD-MOB-003', 'G1R4P5')
      expect(eligible).toBe(false)
    })

    it('should return false for non-existent product', async () => {
      const eligible = await catalogService.isProductEligible('NON-EXISTENT', 'H3B2G7')
      expect(eligible).toBe(false)
    })
  })

  describe('getProductInfrastructureRequirement', () => {
    it('should return fiber for fiber product', async () => {
      const requirement = await catalogService.getProductInfrastructureRequirement('PROD-INT-001')
      expect(requirement).toBe('fiber')
    })

    it('should return dsl for DSL product', async () => {
      const requirement = await catalogService.getProductInfrastructureRequirement('PROD-INT-004')
      expect(requirement).toBe('dsl')
    })

    it('should return mobile5g for 5G mobile product', async () => {
      const requirement = await catalogService.getProductInfrastructureRequirement('PROD-MOB-003')
      expect(requirement).toBe('mobile5g')
    })

    it('should return null for 4G mobile product (no infrastructure requirement)', async () => {
      const requirement = await catalogService.getProductInfrastructureRequirement('PROD-MOB-001')
      expect(requirement).toBeNull()
    })

    it('should return null for non-existent product', async () => {
      const requirement = await catalogService.getProductInfrastructureRequirement('NON-EXISTENT')
      expect(requirement).toBeNull()
    })
  })
})
