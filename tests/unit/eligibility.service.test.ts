import { describe, it, expect, beforeEach } from 'vitest'
import { createEligibilityStore } from '@/store/EligibilityStore.js'
import { createEligibilityService } from '@/services/eligibility/EligibilityService.js'
import type { EligibilityService } from '@/services/eligibility/EligibilityService.js'

describe('EligibilityService', () => {
  let eligibilityService: EligibilityService

  beforeEach(() => {
    const eligibilityStore = createEligibilityStore()
    eligibilityService = createEligibilityService(eligibilityStore)
  })

  describe('validatePostalCodeFormat', () => {
    it('should validate correct postal code format without space', () => {
      expect(eligibilityService.validatePostalCodeFormat('H3B2G7')).toBe(true)
    })

    it('should validate correct postal code format with space', () => {
      expect(eligibilityService.validatePostalCodeFormat('H3B 2G7')).toBe(true)
    })

    it('should validate lowercase postal codes', () => {
      expect(eligibilityService.validatePostalCodeFormat('h3b2g7')).toBe(true)
      expect(eligibilityService.validatePostalCodeFormat('h3b 2g7')).toBe(true)
    })

    it('should reject invalid postal code formats', () => {
      expect(eligibilityService.validatePostalCodeFormat('INVALID')).toBe(false)
      expect(eligibilityService.validatePostalCodeFormat('123456')).toBe(false)
      expect(eligibilityService.validatePostalCodeFormat('H3B-2G7')).toBe(false)
      expect(eligibilityService.validatePostalCodeFormat('H3B  2G7')).toBe(false) // double space
      expect(eligibilityService.validatePostalCodeFormat('')).toBe(false)
    })
  })

  describe('checkEligibility', () => {
    it('should return eligibility for known postal code H3B2G7', async () => {
      const result = await eligibilityService.checkEligibility('H3B2G7')

      expect(result.postalCode).toBe('H3B2G7')
      expect(result.isValid).toBe(true)
      expect(result.eligibility.fiber).toBe(true)
      expect(result.eligibility.dsl).toBe(false)
      expect(result.eligibility.mobile5g).toBe(true)
    })

    it('should normalize postal code with space', async () => {
      const result = await eligibilityService.checkEligibility('H3B 2G7')

      expect(result.postalCode).toBe('H3B2G7')
      expect(result.isValid).toBe(true)
    })

    it('should normalize postal code to uppercase', async () => {
      const result = await eligibilityService.checkEligibility('h3b2g7')

      expect(result.postalCode).toBe('H3B2G7')
      expect(result.isValid).toBe(true)
    })

    it('should return all services unavailable for unknown postal code', async () => {
      const result = await eligibilityService.checkEligibility('Z9Z9Z9')

      expect(result.postalCode).toBe('Z9Z9Z9')
      expect(result.isValid).toBe(true)
      expect(result.eligibility.fiber).toBe(false)
      expect(result.eligibility.dsl).toBe(false)
      expect(result.eligibility.mobile5g).toBe(false)
    })

    it('should throw error for invalid postal code format', async () => {
      await expect(eligibilityService.checkEligibility('INVALID')).rejects.toThrow(
        'Invalid postal code format'
      )
    })

    it('should return eligibility for postal code with DSL only (G1R4P5)', async () => {
      const result = await eligibilityService.checkEligibility('G1R4P5')

      expect(result.eligibility.fiber).toBe(false)
      expect(result.eligibility.dsl).toBe(true)
      expect(result.eligibility.mobile5g).toBe(false)
    })

    it('should return eligibility for postal code with all services (H2X1Y8)', async () => {
      const result = await eligibilityService.checkEligibility('H2X1Y8')

      expect(result.eligibility.fiber).toBe(true)
      expect(result.eligibility.dsl).toBe(true)
      expect(result.eligibility.mobile5g).toBe(true)
    })

    it('should return eligibility for postal code with no services (A1A1A1)', async () => {
      const result = await eligibilityService.checkEligibility('A1A1A1')

      expect(result.eligibility.fiber).toBe(false)
      expect(result.eligibility.dsl).toBe(false)
      expect(result.eligibility.mobile5g).toBe(false)
    })
  })

  describe('isInfrastructureAvailable', () => {
    it('should return true when fiber is available', async () => {
      const available = await eligibilityService.isInfrastructureAvailable('H3B2G7', 'fiber')
      expect(available).toBe(true)
    })

    it('should return false when fiber is not available', async () => {
      const available = await eligibilityService.isInfrastructureAvailable('G1R4P5', 'fiber')
      expect(available).toBe(false)
    })

    it('should return true when dsl is available', async () => {
      const available = await eligibilityService.isInfrastructureAvailable('G1R4P5', 'dsl')
      expect(available).toBe(true)
    })

    it('should return false when dsl is not available', async () => {
      const available = await eligibilityService.isInfrastructureAvailable('H3B2G7', 'dsl')
      expect(available).toBe(false)
    })

    it('should return true when mobile5g is available', async () => {
      const available = await eligibilityService.isInfrastructureAvailable('H3B2G7', 'mobile5g')
      expect(available).toBe(true)
    })

    it('should return false when mobile5g is not available', async () => {
      const available = await eligibilityService.isInfrastructureAvailable('G1R4P5', 'mobile5g')
      expect(available).toBe(false)
    })

    it('should return false for unknown postal code', async () => {
      const available = await eligibilityService.isInfrastructureAvailable('Z9Z9Z9', 'fiber')
      expect(available).toBe(false)
    })
  })

  describe('getAvailableInfrastructure', () => {
    it('should return fiber and mobile5g for H3B2G7', async () => {
      const available = await eligibilityService.getAvailableInfrastructure('H3B2G7')

      expect(available).toEqual(['fiber', 'mobile5g'])
    })

    it('should return only dsl for G1R4P5', async () => {
      const available = await eligibilityService.getAvailableInfrastructure('G1R4P5')

      expect(available).toEqual(['dsl'])
    })

    it('should return all infrastructure types for H2X1Y8', async () => {
      const available = await eligibilityService.getAvailableInfrastructure('H2X1Y8')

      expect(available).toEqual(['fiber', 'dsl', 'mobile5g'])
    })

    it('should return empty array for postal code with no services', async () => {
      const available = await eligibilityService.getAvailableInfrastructure('A1A1A1')

      expect(available).toEqual([])
    })

    it('should return empty array for unknown postal code', async () => {
      const available = await eligibilityService.getAvailableInfrastructure('Z9Z9Z9')

      expect(available).toEqual([])
    })
  })
})
