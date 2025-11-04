/**
 * UC-8: Create Bundle (Internet + Mobile) with Automatic Discount
 *
 * Functional tests for bundle discount application
 */

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createServer } from '@/create-server.js'

describe('UC-8: Bundle Discount', () => {
  let app: any
  let sessionId: string
  let cartId: string

  beforeAll(async () => {
    app = await createServer()
  })

  afterAll(async () => {
    // Cleanup if needed
  })

  describe('Automatic Bundle Discount Application', () => {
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

    it('should NOT apply bundle discount with only Internet', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      expect(response.body.cart.pricing.cartDiscounts).toHaveLength(0)
      expect(response.body.cart.pricing.totalCartDiscount).toBe(0)
    })

    it('should NOT apply bundle discount with only Mobile', async () => {
      // Clear cart first
      await request(app).delete('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      // Re-initialize cart
      await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .expect(200)

      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 2
        })
        .expect(200)

      expect(response.body.cart.pricing.cartDiscounts).toHaveLength(0)
      expect(response.body.cart.pricing.totalCartDiscount).toBe(0)
    })

    it('should automatically apply $25 bundle discount when adding Mobile to Internet', async () => {
      // Add Internet first
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      // Add Mobile (should trigger bundle discount)
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 2
        })
        .expect(200)

      expect(response.body.cart.pricing.cartDiscounts).toHaveLength(1)
      expect(response.body.cart.pricing.cartDiscounts[0]).toMatchObject({
        name: expect.stringContaining('Bundle'),
        type: 'Fixed',
        value: 25,
        appliedAmount: 25,
        scope: 'Cart'
      })
      expect(response.body.cart.pricing.totalCartDiscount).toBe(25)
    })

    it('should automatically apply $25 bundle discount when adding Internet to Mobile', async () => {
      // Clear and reinitialize
      await request(app).delete('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      // Add Mobile first
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 2
        })
        .expect(200)

      // Add Internet (should trigger bundle discount)
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      expect(response.body.cart.pricing.totalCartDiscount).toBe(25)
    })

    it('should reduce monthly recurring total by $25', async () => {
      // Get subtotal before bundle
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001', // $49.99/mo
          quantity: 1
        })
        .expect(200)

      const beforeBundle = await request(app).get('/api/v1/cart').set('x-session-id', sessionId).expect(200)

      const internetMonthly = beforeBundle.body.cart.pricing.totalMonthly

      // Add Mobile to trigger bundle
      const afterBundle = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003', // $45/mo per line × 1
          quantity: 1
        })
        .expect(200)

      const subtotalMonthly = afterBundle.body.cart.pricing.subtotalMonthly
      const totalMonthly = afterBundle.body.cart.pricing.totalMonthly

      // subtotal should be sum of products
      // total should be subtotal - $25
      expect(totalMonthly).toBeCloseTo(subtotalMonthly - 25, 2)
    })

    it('should show discount separately in cart summary', async () => {
      // Add Internet
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      // Add Mobile
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 2
        })
        .expect(200)

      // Get summary
      const response = await request(app).get('/api/v1/cart/summary').set('x-session-id', sessionId).expect(200)

      expect(response.body.pricing.cartDiscounts).toHaveLength(1)
      expect(response.body.pricing.cartDiscounts[0]).toMatchObject({
        name: expect.stringContaining('Bundle'),
        appliedAmount: 25
      })
    })
  })

  describe('Bundle discount with multiple Mobile lines', () => {
    beforeAll(async () => {
      const sessionResponse = await request(app).post('/api/v1/sessions').send({ postalCode: 'H3B2G7' }).expect(200)

      sessionId = sessionResponse.body.sessionId

      await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .send({ postalCode: 'H3B2G7' })
        .expect(200)
    })

    it('should apply bundle discount even with multiple Mobile lines', async () => {
      // Add Internet
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      // Add Mobile with 5 lines
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 5
        })
        .expect(200)

      // Bundle discount should still be $25 (fixed amount)
      expect(response.body.cart.pricing.totalCartDiscount).toBe(25)
    })

    it('should maintain bundle discount when updating Mobile line quantity', async () => {
      // Add Internet + Mobile
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      const addMobileResponse = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 2
        })
        .expect(200)

      const lineItemId = addMobileResponse.body.cart.lineItems.find(
        (item: any) => item.productFamily === 'Mobile'
      ).id

      // Update Mobile quantity
      const response = await request(app)
        .put(`/api/v1/cart/items/${lineItemId}/quantity`)
        .set('x-session-id', sessionId)
        .send({ quantity: 7 })
        .expect(200)

      // Bundle discount should still apply
      expect(response.body.cart.pricing.totalCartDiscount).toBe(25)
    })
  })

  describe('Bundle discount with plan replacement', () => {
    beforeAll(async () => {
      const sessionResponse = await request(app).post('/api/v1/sessions').send({ postalCode: 'H3B2G7' }).expect(200)

      sessionId = sessionResponse.body.sessionId

      await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .send({ postalCode: 'H3B2G7' })
        .expect(200)
    })

    it('should maintain bundle discount when replacing Internet plan', async () => {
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
          quantity: 1
        })
        .expect(200)

      // Replace Internet plan
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-002', // Different Internet plan
          quantity: 1
        })
        .expect(200)

      // Bundle discount should still apply
      expect(response.body.cart.pricing.totalCartDiscount).toBe(25)
      expect(response.body.cart.pricing.cartDiscounts).toHaveLength(1)
    })

    it('should maintain bundle discount when replacing Mobile plan', async () => {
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

      // Replace Mobile plan
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-001', // Different Mobile plan
          quantity: 1
        })
        .expect(200)

      // Bundle discount should still apply
      expect(response.body.cart.pricing.totalCartDiscount).toBe(25)
    })
  })

})
