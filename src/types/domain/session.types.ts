import type { ServiceAvailability } from '../salesforce/eligibility.types.js'

/**
 * Session model
 * Stores user's postal code and eligibility result
 */
export interface Session {
  id: string
  postalCode: string
  eligibility: ServiceAvailability
  createdAt: string // ISO timestamp
  expiresAt: string // ISO timestamp (30 min from last activity)
  lastActivityAt: string // ISO timestamp
}
