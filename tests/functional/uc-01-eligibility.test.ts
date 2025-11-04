/**
 * UC-1: Check Service Eligibility
 *
 * Functional tests for service eligibility validation based on postal code
 */

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createServer } from '@/create-server.js'

describe('UC-1: Check Service Eligibility', () => {
  let app: any

  beforeAll(async () => {
    app = await createServer()
  })

  afterAll(async () => {
    // Cleanup if needed
  })

  describe('Valid Postal Code Eligibility', () => {
    it('should return eligibility for postal code with fiber and 5G (H3B2G7)', async () => {
      // Create session - eligibility check is performed during session creation
      const response = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B2G7' })
        .expect(200)

      expect(response.body).toMatchObject({
        sessionId: expect.any(String),
        postalCode: 'H3B2G7',
        eligibility: {
          postalCode: 'H3B2G7',
          fiber: true,
          dsl: false,
          mobile5g: true
        },
        expiresAt: expect.any(String)
      })
    })


    it('should normalize postal code with spaces', async () => {
      const response = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'H3B 2G7' })
        .expect(200)

      expect(response.body.postalCode).toBe('H3B2G7')
      expect(response.body.sessionId).toBeDefined()
    })
  })

  describe('Invalid Postal Code Format', () => {
    it('should reject invalid postal code format', async () => {
      const response = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'INVALID' })
        .expect(400)

      expect(response.body.error).toBe('Validation failed')
    })

    it('should reject numeric-only postal code', async () => {
      const response = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: '123456' })
        .expect(400)

      expect(response.body.error).toBe('Validation failed')
    })

    it('should reject empty postal code', async () => {
      const response = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: '' })
        .expect(400)

      expect(response.body.error).toBe('Validation failed')
    })
  })

  describe('Unknown Postal Code', () => {
    it('should return all services false for unknown postal code', async () => {
      const response = await request(app)
        .post('/api/v1/sessions')
        .send({ postalCode: 'Z9Z9Z9' })
        .expect(200)

      expect(response.body.eligibility).toMatchObject({
        postalCode: 'Z9Z9Z9',
        fiber: false,
        dsl: false,
        mobile5g: false
      })
    })
  })

})
