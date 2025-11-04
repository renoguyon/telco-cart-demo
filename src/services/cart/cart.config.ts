/**
 * Cart configuration constants
 */
export const CART_CONFIG = {
  // Cart expires after 30 minutes of inactivity
  EXPIRATION_TIME_MINUTES: 30,

  // Extend expiration on every cart update
  AUTO_EXTEND_ON_UPDATE: true,

  // Cleanup expired carts every X minutes
  CLEANUP_INTERVAL_MINUTES: 10
}
