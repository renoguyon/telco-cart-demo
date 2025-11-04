/**
 * Type augmentation for dotpress/Express
 * Extends Request interface to include custom properties
 */

declare global {
  namespace Express {
    interface Request {
      /**
       * Session ID extracted from x-session-id header
       * Populated by session middleware for authenticated routes
       */
      sessionId: string
    }
  }
}

export {}
