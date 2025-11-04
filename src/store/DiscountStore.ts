import discountsData from '../data/discounts.json' with { type: 'json' }

import type { DiscountSchedule } from '@/types/salesforce/discount.types.js'

/**
 * DiscountStore
 *
 * In-memory storage for discount schedules.
 * Loads data from discounts.json fixture.
 */
export interface DiscountStore {
  /**
   * Get all active discounts
   */
  getAllDiscounts: () => Promise<DiscountSchedule[]>

  /**
   * Get discount by ID
   */
  getDiscountById: (discountId: string) => Promise<DiscountSchedule | null>

  /**
   * Get active discounts (IsActive = true and within date range)
   */
  getActiveDiscounts: () => Promise<DiscountSchedule[]>
}

/**
 * Create DiscountStore instance
 */
export const createDiscountStore = (): DiscountStore => {
  const discounts: DiscountSchedule[] = discountsData.discounts as DiscountSchedule[]

  // Helper to check if discount is active based on date range
  const isDiscountActive = (discount: DiscountSchedule): boolean => {
    if (!discount.IsActive) return false

    const now = new Date()

    // Check start date
    if (discount.vlocity_cmt__EffectiveStartDate__c) {
      const startDate = new Date(discount.vlocity_cmt__EffectiveStartDate__c)
      if (now < startDate) return false
    }

    // Check end date
    if (discount.vlocity_cmt__EffectiveEndDate__c) {
      const endDate = new Date(discount.vlocity_cmt__EffectiveEndDate__c)
      if (now > endDate) return false
    }

    return true
  }

  return {
    getAllDiscounts: async () => {
      return discounts
    },

    getDiscountById: async (discountId: string) => {
      const discount = discounts.find((d) => d.Id === discountId)
      return discount ?? null
    },

    getActiveDiscounts: async () => {
      return discounts.filter(isDiscountActive)
    }
  }
}
