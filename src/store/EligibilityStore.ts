import eligibilityData from '../data/eligibility.json' with { type: 'json' }

import type { ServiceAvailability } from '@/types/salesforce/eligibility.types.js'

/**
 * EligibilityStore
 *
 * In-memory storage for postal code eligibility mappings.
 * Loads data from eligibility.json fixture.
 */
export interface EligibilityStore {
  /**
   * Get service availability for a postal code
   */
  getEligibility: (postalCode: string) => Promise<ServiceAvailability | null>

  /**
   * Get all eligibility mappings
   */
  getAllEligibility: () => Promise<ServiceAvailability[]>

  /**
   * Check if postal code exists in mappings
   */
  hasPostalCode: (postalCode: string) => Promise<boolean>
}

/**
 * Create EligibilityStore instance
 */
export const createEligibilityStore = (): EligibilityStore => {
  const eligibilityMappings: ServiceAvailability[] = eligibilityData.postalCodeMappings as ServiceAvailability[]

  // Helper to normalize postal code format (remove spaces, uppercase)
  const normalizePostalCode = (postalCode: string): string => {
    return postalCode.replace(/\s+/g, '').toUpperCase()
  }

  return {
    getEligibility: async (postalCode: string) => {
      const normalized = normalizePostalCode(postalCode)
      const eligibility = eligibilityMappings.find((mapping) => normalizePostalCode(mapping.postalCode) === normalized)
      return eligibility ?? null
    },

    getAllEligibility: async () => {
      return eligibilityMappings
    },

    hasPostalCode: async (postalCode: string) => {
      const normalized = normalizePostalCode(postalCode)
      return eligibilityMappings.some((mapping) => normalizePostalCode(mapping.postalCode) === normalized)
    }
  }
}
