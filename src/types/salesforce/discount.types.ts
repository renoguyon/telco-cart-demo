import type { ProductFamily } from './product.types.js'

/**
 * Discount types in Salesforce CPQ
 */
export type DiscountType = 'Percentage' | 'Fixed' | 'Override'

/**
 * Discount application scope
 */
export type DiscountScope = 'LineItem' | 'Cart' | 'Category'

/**
 * Represents a Salesforce vlocity_cmt__DiscountSchedule__c object
 */
export interface DiscountSchedule {
  Id: string
  Name: string
  vlocity_cmt__DiscountType__c: DiscountType
  vlocity_cmt__DiscountValue__c: number // Percentage (0-100) or Fixed amount
  vlocity_cmt__ApplyTo__c: DiscountScope
  IsActive: boolean

  // Eligibility conditions
  vlocity_cmt__RequiredProductFamilies__c?: ProductFamily[] // e.g., ['Internet', 'Mobile']
  vlocity_cmt__MinimumQuantity__c?: number | null
  vlocity_cmt__EffectiveStartDate__c?: string | null // ISO date
  vlocity_cmt__EffectiveEndDate__c?: string | null // ISO date
}
