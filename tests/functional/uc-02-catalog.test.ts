/**
 * UC-2: Browse Filtered Product Catalog
 *
 * Functional tests for product catalog filtering based on eligibility
 */

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createServer } from '@/create-server.js'

describe('UC-2: Browse Filtered Product Catalog', () => {
  let app: any

  beforeAll(async () => {
    app = await createServer()
  })

  afterAll(async () => {
    // Cleanup if needed
  })

  describe('Fiber-eligible postal code (H3B2G7)', () => {
    it('should return fiber internet products for fiber-eligible postal code', async () => {
      // Create session with postal code
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      const sessionId = sessionResponse.body.sessionId

      const response = await request(app)
        .get('/api/v1/catalog/products?family=Internet')
        .set('x-session-id', sessionId)
        .expect(200)

      expect(response.body.products).toBeDefined()
      expect(response.body.products.length).toBeGreaterThan(0)

      // Should include fiber products
      const fiberProducts = response.body.products.filter((p: any) => p.requiredInfrastructure === 'fiber')
      expect(fiberProducts.length).toBeGreaterThan(0)

      // Should NOT include DSL products (not eligible)
      const dslProducts = response.body.products.filter((p: any) => p.requiredInfrastructure === 'dsl')
      expect(dslProducts.length).toBe(0)
    })

    it('should return 5G mobile products for 5G-eligible postal code', async () => {
      // Create session with postal code
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      const sessionId = sessionResponse.body.sessionId

      const response = await request(app)
        .get('/api/v1/catalog/products?family=Mobile')
        .set('x-session-id', sessionId)
        .expect(200)

      expect(response.body.products).toBeDefined()

      // Should include 5G products
      const mobile5gProducts = response.body.products.filter((p: any) => p.requiredInfrastructure === 'mobile5g')
      expect(mobile5gProducts.length).toBeGreaterThan(0)

      // Should also include 4G products (no infrastructure requirement)
      const mobile4gProducts = response.body.products.filter((p: any) => !p.requiredInfrastructure)
      expect(mobile4gProducts.length).toBeGreaterThan(0)
    })

    it('should return all eligible products without family filter', async () => {
      // Create session with postal code
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      const sessionId = sessionResponse.body.sessionId

      const response = await request(app)
        .get('/api/v1/catalog/products')
        .set('x-session-id', sessionId)
        .expect(200)

      expect(response.body.products).toBeDefined()
      expect(response.body.products.length).toBeGreaterThan(0)

      // Should include both Internet and Mobile
      const internetProducts = response.body.products.filter((p: any) => p.family === 'Internet')
      const mobileProducts = response.body.products.filter((p: any) => p.family === 'Mobile')

      expect(internetProducts.length).toBeGreaterThan(0)
      expect(mobileProducts.length).toBeGreaterThan(0)
    })

    it('should include complete pricing details for each product', async () => {
      // Create session with postal code
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      const sessionId = sessionResponse.body.sessionId

      const response = await request(app)
        .get('/api/v1/catalog/products')
        .set('x-session-id', sessionId)
        .expect(200)

      const product = response.body.products[0]
      expect(product).toMatchObject({
        id: expect.any(String),
        name: expect.any(String),
        family: expect.stringMatching(/Internet|Mobile/),
        monthlyPrice: expect.any(Number),
        oneTimeCharge: expect.any(Number),
        minQuantity: expect.any(Number),
        maxQuantity: expect.any(Number)
      })
    })
  })


  describe('Get product by ID', () => {
    it('should return specific product by ID', async () => {
      const response = await request(app)
        .get('/api/v1/catalog/products/PROD-INT-001')
        .expect(200)

      expect(response.body.product).toMatchObject({
        id: 'PROD-INT-001',
        name: expect.any(String),
        family: 'Internet'
      })
    })

    it('should return 404 for non-existent product', async () => {
      const response = await request(app)
        .get('/api/v1/catalog/products/INVALID-PRODUCT')
        .expect(404)

      expect(response.body.status).toBe(404)
    })
  })

  describe('Validation', () => {
    it('should reject catalog request without session', async () => {
      const response = await request(app)
        .get('/api/v1/catalog/products')
        .expect(401)

      expect(response.body.message).toContain('session')
    })
  })
})
