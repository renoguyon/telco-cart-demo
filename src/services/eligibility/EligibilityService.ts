import type { EligibilityStore } from '@/store/EligibilityStore.js'
import type { EligibilityResult } from '@/types/salesforce/eligibility.types.js'
import type { InfrastructureType } from '@/types/salesforce/product.types.js'

/**
 * EligibilityService
 *
 * Manages service availability validation based on geographic location.
 * Simulates Salesforce Communications Cloud ServiceAvailability checks.
 */
export interface EligibilityService {
  /**
   * Check service availability for a postal code
   *
   * @param postalCode - Canadian postal code (format: A1A1A1 or A1A 1A1)
   * @returns Promise<EligibilityResult> with available services
   * @throws ValidationError if postal code format is invalid
   */
  checkEligibility: (postalCode: string) => Promise<EligibilityResult>

  /**
   * Validate if a specific infrastructure type is available
   *
   * @param postalCode - Postal code to check
   * @param infrastructure - Infrastructure type required
   * @returns Promise<boolean> true if infrastructure is available, false otherwise
   */
  isInfrastructureAvailable: (postalCode: string, infrastructure: InfrastructureType) => Promise<boolean>

  /**
   * Validate postal code format
   *
   * @param postalCode - Postal code string to validate
   * @returns boolean true if format is valid (Canadian format)
   */
  validatePostalCodeFormat: (postalCode: string) => boolean

  /**
   * Get all available infrastructure types for a postal code
   *
   * @param postalCode - Postal code to check
   * @returns Promise<InfrastructureType[]> Array of available infrastructure types
   */
  getAvailableInfrastructure: (postalCode: string) => Promise<InfrastructureType[]>
}

/**
 * Canadian postal code regex: A1A1A1 or A1A 1A1
 * Format: Letter-Digit-Letter space Digit-Letter-Digit
 */
const CANADIAN_POSTAL_CODE_REGEX = /^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i

/**
 * Create EligibilityService instance
 */
export const createEligibilityService = (eligibilityStore: EligibilityStore): EligibilityService => {
  const normalizePostalCode = (postalCode: string): string => {
    return postalCode.replace(/\s+/g, '').toUpperCase()
  }

  return {
    validatePostalCodeFormat: (postalCode: string) => {
      return CANADIAN_POSTAL_CODE_REGEX.test(postalCode)
    },

    checkEligibility: async (postalCode: string) => {
      const normalized = normalizePostalCode(postalCode)

      // Validate format
      const isValid = CANADIAN_POSTAL_CODE_REGEX.test(postalCode)
      if (!isValid) {
        throw new Error(`Invalid postal code format: ${postalCode}`)
      }

      // Get eligibility from store
      const eligibility = await eligibilityStore.getEligibility(normalized)

      // If postal code not found, return default (all services unavailable)
      if (!eligibility) {
        return {
          postalCode: normalized,
          isValid: true,
          eligibility: {
            postalCode: normalized,
            fiber: false,
            dsl: false,
            mobile5g: false
          }
        }
      }

      return {
        postalCode: normalized,
        isValid: true,
        eligibility
      }
    },

    isInfrastructureAvailable: async (postalCode: string, infrastructure: InfrastructureType) => {
      const normalized = normalizePostalCode(postalCode)
      const eligibility = await eligibilityStore.getEligibility(normalized)

      if (!eligibility) return false

      // Map infrastructure type to eligibility field
      switch (infrastructure) {
        case 'fiber':
          return eligibility.fiber
        case 'dsl':
          return eligibility.dsl
        case 'mobile5g':
          return eligibility.mobile5g
        default:
          return false
      }
    },

    getAvailableInfrastructure: async (postalCode: string) => {
      const normalized = normalizePostalCode(postalCode)
      const eligibility = await eligibilityStore.getEligibility(normalized)

      if (!eligibility) return []

      const available: InfrastructureType[] = []
      if (eligibility.fiber) available.push('fiber')
      if (eligibility.dsl) available.push('dsl')
      if (eligibility.mobile5g) available.push('mobile5g')

      return available
    }
  }
}
