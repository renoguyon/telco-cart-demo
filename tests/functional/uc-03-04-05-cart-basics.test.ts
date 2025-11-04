/**
 * UC-3: Initialize Empty Cart
 * UC-4: Add Internet Plan to Cart
 * UC-5: Attempt to Add Second Internet Plan (Replacement)
 *
 * Functional tests for basic cart operations
 */

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createServer } from '@/create-server.js'

describe('UC-3, UC-4, UC-5: Cart Basics', () => {
  let app: any
  let sessionId: string

  beforeAll(async () => {
    app = await createServer()
  })

  afterAll(async () => {
    // Cleanup if needed
  })

  describe('UC-3: Initialize Empty Cart', () => {
    it('should create new cart with unique ID', async () => {
      // Create session with postal code
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      sessionId = sessionResponse.body.sessionId

      // Initialize cart (uses postal code from session)
      const response = await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .expect(200)

      expect(response.body.cart).toMatchObject({
        id: expect.any(String),
        sessionId,
        postalCode: 'H3B2G7',
        state: 'draft',
        lineItems: [],
        eligibility: {
          postalCode: 'H3B2G7',
          fiber: true,
          dsl: false,
          mobile5g: true
        },
        pricing: {
          subtotalMonthly: 0,
          subtotalOneTime: 0,
          totalMonthly: 0,
          totalOneTime: 0,
          grandTotal: 0
        }
      })
    })

    it('should store postal code context in cart', async () => {
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      sessionId = sessionResponse.body.sessionId

      const response = await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .expect(200)

      expect(response.body.cart.postalCode).toBe('H3B2G7')
      expect(response.body.cart.eligibility.postalCode).toBe('H3B2G7')
    })

    it('should have empty line items and zero totals', async () => {
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      sessionId = sessionResponse.body.sessionId

      const response = await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .expect(200)

      expect(response.body.cart.lineItems).toEqual([])
      expect(response.body.cart.pricing.subtotalMonthly).toBe(0)
      expect(response.body.cart.pricing.totalMonthly).toBe(0)
      expect(response.body.cart.pricing.grandTotal).toBe(0)
    })
  })

  describe('UC-4: Add Internet Plan to Cart', () => {
    let cartId: string

    beforeAll(async () => {
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      sessionId = sessionResponse.body.sessionId

      const cartResponse = await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .expect(200)

      cartId = cartResponse.body.cart.id
    })

    it('should add Internet plan to empty cart', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001', // Fiber 100 Internet
          quantity: 1
        })
        .expect(200)

      expect(response.body.cart.lineItems).toHaveLength(1)
      expect(response.body.cart.lineItems[0]).toMatchObject({
        productId: 'PROD-INT-001',
        productFamily: 'Internet',
        quantity: 1,
        unitPriceMonthly: expect.any(Number),
        unitPriceOneTime: expect.any(Number)
      })
    })

    it('should calculate monthly recurring charges', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      const pricing = response.body.cart.pricing
      expect(pricing.subtotalMonthly).toBeGreaterThan(0)
      expect(pricing.totalMonthly).toBeGreaterThan(0)
      expect(pricing.totalMonthly).toBe(pricing.subtotalMonthly) // No discounts yet
    })

    it('should calculate one-time charges', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      const pricing = response.body.cart.pricing
      expect(pricing.subtotalOneTime).toBeGreaterThan(0)
      expect(pricing.totalOneTime).toBe(pricing.subtotalOneTime)
    })

    it('should calculate grand total (first month)', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      const pricing = response.body.cart.pricing
      expect(pricing.grandTotal).toBe(pricing.totalMonthly + pricing.totalOneTime)
    })

    it('should update cart state to active', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      expect(response.body.cart.state).toBe('active')
    })
  })

  describe('UC-5: Replace Internet Plan', () => {
    beforeAll(async () => {
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      sessionId = sessionResponse.body.sessionId

      await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .expect(200)
    })

    it('should replace existing Internet plan with new one', async () => {
      // Add first Internet plan
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001', // Fiber 100
          quantity: 1
        })
        .expect(200)

      // Add second Internet plan (should replace)
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-002', // Fiber 500
          quantity: 1
        })
        .expect(200)

      // Should have only 1 Internet product
      expect(response.body.cart.lineItems).toHaveLength(1)
      expect(response.body.cart.lineItems[0].productId).toBe('PROD-INT-002')
    })

    it('should recalculate pricing after replacement', async () => {
      // Add first Internet plan
      const firstResponse = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      const firstPrice = firstResponse.body.cart.pricing.totalMonthly

      // Replace with different plan
      const secondResponse = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-002',
          quantity: 1
        })
        .expect(200)

      const secondPrice = secondResponse.body.cart.pricing.totalMonthly

      // Prices should be different (Fiber 500 costs more than Fiber 100)
      expect(secondPrice).not.toBe(firstPrice)
      expect(secondPrice).toBeGreaterThan(firstPrice)
    })

    it('should maintain only 1 Internet plan in cart', async () => {
      // Add first Internet plan
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      // Try to add multiple different Internet plans
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-002',
          quantity: 1
        })
        .expect(200)

      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-003',
          quantity: 1
        })
        .expect(200)

      // Get final cart
      const response = await request(app).get('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      const internetItems = response.body.cart.lineItems.filter((item: any) => item.productFamily === 'Internet')
      expect(internetItems).toHaveLength(1)
      expect(internetItems[0].productId).toBe('PROD-INT-003') // Last one added
    })
  })

  describe('Validation and Error Handling', () => {
    beforeAll(async () => {
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      sessionId = sessionResponse.body.sessionId

      await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .expect(200)
    })

    it('should reject invalid product ID', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'INVALID-PRODUCT',
          quantity: 1
        })
        .expect(400)

      expect(response.body.error || response.body.message).toBeDefined()
    })

    it('should reject negative quantity', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: -1
        })
        .expect(400)

      expect(response.body.error).toBe('Validation failed')
    })

    it('should default to quantity 1 if not specified', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001'
          // No quantity specified
        })
        .expect(200)

      expect(response.body.cart.lineItems[0].quantity).toBe(1)
    })
  })
})
