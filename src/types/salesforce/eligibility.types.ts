/**
 * Represents service availability for a geographic location
 * Maps to Salesforce ServiceAvailability object
 */
export interface ServiceAvailability {
  postalCode: string
  fiber: boolean
  dsl: boolean
  mobile5g: boolean
}

/**
 * Eligibility check result
 */
export interface EligibilityResult {
  postalCode: string
  isValid: boolean
  eligibility: ServiceAvailability
}
