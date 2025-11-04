import { badRequestError, unauthorizedError, type RouteMiddleware } from 'dotpress'

import { sessionStore } from '@/http/services.js'

/**
 * Session Middleware
 *
 * Validates x-session-id header and attaches sessionId to request
 * Ensures session exists and is not expired
 */

export const sessionMiddleware: RouteMiddleware = async (ctx) => {
  const sessionId = ctx.req.headers['x-session-id']

  // Check if header is present
  if (!sessionId) {
    return unauthorizedError('Missing x-session-id header')
  }

  // Validate header is string (not array)
  if (Array.isArray(sessionId)) {
    return badRequestError('x-session-id must be a single value')
  }

  // Check if session exists
  const session = await sessionStore.findById(sessionId)
  if (!session) {
    return unauthorizedError('Invalid session ID')
  }

  // Check if session is expired
  const now = new Date()
  if (new Date(session.expiresAt) < now) {
    return unauthorizedError('Session expired')
  }

  // Attach sessionId to request for use in handlers
  ctx.req.sessionId = sessionId
  return
}
