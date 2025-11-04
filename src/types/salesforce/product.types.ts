/**
 * Product family types in Salesforce Communications Cloud
 */
export type ProductFamily = 'Internet' | 'Mobile'

/**
 * Types of infrastructure services
 */
export type InfrastructureType = 'fiber' | 'dsl' | 'mobile5g'

/**
 * Product attributes for Internet plans
 */
export interface InternetAttributes {
  downloadSpeedMbps: number
  uploadSpeedMbps: number
  dataAllowance: 'unlimited' | number // GB or unlimited
  technology: InfrastructureType // fiber, dsl
}

/**
 * Product attributes for Mobile plans
 */
export interface MobileAttributes {
  dataAllowanceGB: number
  voiceMinutes: 'unlimited' | number
  smsIncluded: boolean
  networkType: '4G' | '5G'
}

/**
 * Represents a Salesforce Product2 object
 */
export interface Product2 {
  Id: string
  Name: string
  ProductCode: string
  Family: ProductFamily
  Description?: string
  IsActive: boolean

  // Quantity constraints (maps to vlocity_cmt__MinQuantity__c and vlocity_cmt__MaxQuantity__c)
  vlocity_cmt__MinQuantity__c?: number
  vlocity_cmt__MaxQuantity__c?: number

  // Custom fields for telecom products
  vlocity_cmt__JSONAttribute__c?: InternetAttributes | MobileAttributes // Serialized product attributes
}

/**
 * Represents a Salesforce PricebookEntry
 */
export interface PricebookEntry {
  Id: string
  Product2Id: string
  UnitPrice: number // Monthly recurring price
  IsActive: boolean

  // Custom pricing fields
  vlocity_cmt__RecurringCharge__c: number // Monthly recurring
  vlocity_cmt__OneTimeCharge__c: number // Installation/activation fee
}
