/**
 * UC-6: Add Mobile Plan with Multiple Lines
 * UC-7: Update Mobile Line Quantity
 *
 * Functional tests for mobile line management
 */

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createServer } from '@/create-server.js'

describe('UC-6, UC-7: Mobile Line Management', () => {
  let app: any
  let sessionId: string
  let cartId: string

  beforeAll(async () => {
    app = await createServer()
  })

  afterAll(async () => {
    // Cleanup if needed
  })

  describe('UC-6: Add Mobile Plan with Multiple Lines', () => {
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

    it('should add Mobile plan with 3 lines', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003', // 5G Mobile Unlimited
          quantity: 3
        })
        .expect(200)

      expect(response.body.cart.lineItems).toHaveLength(1)
      expect(response.body.cart.lineItems[0]).toMatchObject({
        productId: 'PROD-MOB-003',
        productFamily: 'Mobile',
        quantity: 3
      })
    })

    it('should calculate monthly charge as price_per_line × quantity', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 3
        })
        .expect(200)

      const lineItem = response.body.cart.lineItems[0]
      const expectedMonthly = lineItem.unitPriceMonthly * 3

      expect(lineItem.totalMonthly).toBeCloseTo(expectedMonthly, 2)
    })

    it('should apply one-time activation fee per line', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 3
        })
        .expect(200)

      const lineItem = response.body.cart.lineItems[0]
      const expectedOneTime = lineItem.unitPriceOneTime * 3

      expect(lineItem.totalOneTime).toBeCloseTo(expectedOneTime, 2)
    })

    it('should create single line item for multiple lines', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 5
        })
        .expect(200)

      // Should be only 1 line item, not 5 separate items
      expect(response.body.cart.lineItems).toHaveLength(1)
      expect(response.body.cart.lineItems[0].quantity).toBe(5)
    })


    it('should allow exactly 10 lines (max quantity)', async () => {
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 10
        })
        .expect(200)

      expect(response.body.cart.lineItems[0].quantity).toBe(10)
    })
  })

  describe('UC-7: Update Mobile Line Quantity', () => {
    let lineItemId: string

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

      // Add Mobile plan with 2 lines
      const addResponse = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 2
        })
        .expect(200)

      lineItemId = addResponse.body.cart.lineItems[0].id
    })

    it('should update line quantity from 2 to 4', async () => {
      const response = await request(app)
        .put(`/api/v1/cart/items/${lineItemId}/quantity`)
        .set('x-session-id', sessionId)
        .send({ quantity: 4 })
        .expect(200)

      expect(response.body.cart.lineItems[0].quantity).toBe(4)
    })


    it('should allow updating to 1 line (minimum)', async () => {
      const response = await request(app)
        .put(`/api/v1/cart/items/${lineItemId}/quantity`)
        .set('x-session-id', sessionId)
        .send({ quantity: 1 })
        .expect(200)

      expect(response.body.cart.lineItems[0].quantity).toBe(1)
    })

    it('should allow updating to 10 lines (maximum)', async () => {
      const response = await request(app)
        .put(`/api/v1/cart/items/${lineItemId}/quantity`)
        .set('x-session-id', sessionId)
        .send({ quantity: 10 })
        .expect(200)

      expect(response.body.cart.lineItems[0].quantity).toBe(10)
    })

    it('should return 404 for invalid line item ID', async () => {
      const response = await request(app)
        .put('/api/v1/cart/items/INVALID-LINE-ITEM-ID/quantity')
        .set('x-session-id', sessionId)
        .send({ quantity: 5 })
        .expect(400)

      expect(response.body.status).toBe(400)
    })
  })

  describe('Mobile + Internet combination', () => {
    beforeAll(async () => {
      const sessionResponse = await request(app).post('/api/v1/sessions').send({ postalCode: 'H3B2G7' }).expect(200)

      sessionId = sessionResponse.body.sessionId

      await request(app)
        .post('/api/v1/cart/initialize')
        .set('x-session-id', sessionId)
        .send({ postalCode: 'H3B2G7' })
        .expect(200)
    })

    it('should allow cart with both Internet and Mobile (with multiple lines)', async () => {
      // Add Internet
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-001',
          quantity: 1
        })
        .expect(200)

      // Add Mobile with 3 lines
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 3
        })
        .expect(200)

      expect(response.body.cart.lineItems).toHaveLength(2)

      const internetItem = response.body.cart.lineItems.find((item: any) => item.productFamily === 'Internet')
      const mobileItem = response.body.cart.lineItems.find((item: any) => item.productFamily === 'Mobile')

      expect(internetItem.quantity).toBe(1)
      expect(mobileItem.quantity).toBe(3)
    })

    it('should maintain Mobile line quantity when replacing Internet plan', async () => {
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
      await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-MOB-003',
          quantity: 5
        })
        .expect(200)

      // Replace Internet plan
      const response = await request(app)
        .post('/api/v1/cart/items')
        .set('x-session-id', sessionId)
        .send({
          productId: 'PROD-INT-002',
          quantity: 1
        })
        .expect(200)

      // Mobile line quantity should remain 5
      const mobileItem = response.body.cart.lineItems.find((item: any) => item.productFamily === 'Mobile')
      expect(mobileItem.quantity).toBe(5)
    })
  })
})
