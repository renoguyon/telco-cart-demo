/**
 * UC-9: Remove Product and Lose Bundle Discount
 * UC-10: Attempt to Add Ineligible Product
 * UC-11: Get Cart Summary with Breakdown
 * UC-12: Clear Cart
 *
 * Functional tests for advanced cart scenarios
 */

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createServer } from '@/create-server.js'

describe('UC-9, UC-10, UC-11, UC-12: Advanced Scenarios', () => {
  let app: any

  beforeAll(async () => {
    app = await createServer()
  })

  afterAll(async () => {
    // Cleanup if needed
  })

  describe('UC-9: Remove Product and Lose Bundle Discount', () => {
    let sessionId: string
    let internetLineItemId: string
    let mobileLineItemId: string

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

      // Create bundle: Internet + Mobile
      const internetResponse = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      internetLineItemId = internetResponse.body.cart.lineItems[0].id

      const mobileResponse = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 2
        })
        .expect(200)

      mobileLineItemId = mobileResponse.body.cart.lineItems.find((item: any) => item.productFamily === 'Mobile').id
    })

    it('should have bundle discount applied initially', async () => {
      const response = await request(app).get('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      expect(response.body.cart.pricing.totalCartDiscount).toBe(25)
      expect(response.body.cart.pricing.cartDiscounts).toHaveLength(1)
    })

    it('should remove bundle discount when removing Internet plan', async () => {
      const response = await request(app)
        .delete(`/api/v1/cart/items/${internetLineItemId}`)
        .set('x-session-id', sessionId)
        .expect(200)

      // Bundle discount should be removed
      expect(response.body.cart.pricing.cartDiscounts).toHaveLength(0)
      expect(response.body.cart.pricing.totalCartDiscount).toBe(0)

      // Only Mobile plan should remain
      expect(response.body.cart.lineItems).toHaveLength(1)
      expect(response.body.cart.lineItems[0].productFamily).toBe('Mobile')
    })

  })

  describe('UC-11: Get Cart Summary with Breakdown', () => {
    let sessionId: string

    beforeAll(async () => {
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      sessionId = sessionResponse.body.sessionId

      await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      // Create bundle
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 2
        })
        .expect(200)
    })

    it('should return cart summary with detailed breakdown', async () => {
      const response = await request(app).get('/api/v1/cart/summary').set('x-session-id', sessionId).expect(200)

      expect(response.body).toMatchObject({
        cartId: expect.any(String),
        itemCount: 2,
        pricing: {
          subtotalMonthly: expect.any(Number),
          subtotalOneTime: expect.any(Number),
          cartDiscounts: expect.arrayContaining([
            expect.objectContaining({
              name: expect.stringContaining('Bundle'),
              appliedAmount: 25
            })
          ]),
          totalCartDiscount: 25,
          totalMonthly: expect.any(Number),
          totalOneTime: expect.any(Number),
          grandTotal: expect.any(Number)
        }
      })
    })

    it('should show correct item count', async () => {
      const response = await request(app).get('/api/v1/cart/summary').set('x-session-id', sessionId).expect(200)

      expect(response.body.itemCount).toBe(2) // Internet + Mobile
    })

    it('should include discount details in summary', async () => {
      const response = await request(app).get('/api/v1/cart/summary').set('x-session-id', sessionId).expect(200)

      const discount = response.body.pricing.cartDiscounts[0]
      expect(discount).toMatchObject({
        discountId: expect.any(String),
        name: expect.any(String),
        type: 'Fixed',
        value: 25,
        appliedAmount: 25,
        scope: 'Cart'
      })
    })

    it('should return summary without full line items details', async () => {
      const response = await request(app).get('/api/v1/cart/summary').set('x-session-id', sessionId).expect(200)

      // Summary should NOT include lineItems array
      expect(response.body.lineItems).toBeUndefined()
      expect(response.body.eligibility).toBeUndefined()
    })
  })

  describe('UC-12: Clear Cart', () => {
    let sessionId: string

    beforeAll(async () => {
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      sessionId = sessionResponse.body.sessionId

      await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      // Add products
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 2
        })
        .expect(200)
    })

    it('should clear all line items from cart', async () => {
      const response = await request(app).delete('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      expect(response.body).toMatchObject({
        success: true,
        message: expect.stringContaining('cleared')
      })

      // Verify cart is empty
      const cartResponse = await request(app).get('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      expect(cartResponse.body.cart.lineItems).toHaveLength(0)
    })

    it('should remove all applied discounts', async () => {
      await request(app).delete('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      const cartResponse = await request(app).get('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      expect(cartResponse.body.cart.pricing.cartDiscounts).toHaveLength(0)
      expect(cartResponse.body.cart.pricing.totalCartDiscount).toBe(0)
    })

    it('should reset all totals to zero', async () => {
      await request(app).delete('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      const cartResponse = await request(app).get('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      expect(cartResponse.body.cart.pricing).toMatchObject({
        subtotalMonthly: 0,
        subtotalOneTime: 0,
        totalMonthly: 0,
        totalOneTime: 0,
        grandTotal: 0
      })
    })

    it('should preserve postal code context after clearing', async () => {
      await request(app).delete('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      const cartResponse = await request(app).get('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      expect(cartResponse.body.cart.postalCode).toBe('H3B2G7')
      expect(cartResponse.body.cart.eligibility.postalCode).toBe('H3B2G7')
    })

    it('should allow adding products to cart after clearing', async () => {
      await request(app).delete('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      // Add new product
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-002',
          quantity: 1
        })
        .expect(200)

      expect(response.body.cart.lineItems).toHaveLength(1)
      expect(response.body.cart.lineItems[0].productId).toBe('PROD-INT-002')
    })

    it('should reset cart state to draft after clearing', async () => {
      await request(app).delete('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      const cartResponse = await request(app).get('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      expect(cartResponse.body.cart.state).toBe('draft')
    })
  })

  describe('Cart Validation', () => {
    let sessionId: string

    beforeAll(async () => {
      const sessionResponse = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      sessionId = sessionResponse.body.sessionId

      await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .send({ postalCode: 'H3B2G7' })
        .expect(200)
    })

    it('should validate cart with valid products', async () => {
      // Add valid products
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      const response = await request(app).post('/api/v1/cart/validate').set('x-session-id', sessionId).expect(200)

      expect(response.body).toMatchObject({
        isValid: true,
        errors: []
      })
    })

    it('should return validation result for empty cart', async () => {
      const response = await request(app).post('/api/v1/cart/validate').set('x-session-id', sessionId).expect(200)

      expect(response.body.isValid).toBe(true)
      expect(response.body.errors).toEqual([])
    })
  })
})
