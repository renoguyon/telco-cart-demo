import { randomUUID } from 'crypto'

import type { Session } from '@/types/domain/session.types.js'
import type { ServiceAvailability } from '@/types/index.js'

/**
 * SessionStore
 *
 * In-memory storage for user sessions.
 * Sessions expire after 30 minutes of inactivity.
 */
export interface SessionStore {
  /**
   * Create a new session with postal code and eligibility
   */
  create: (data: { postalCode: string; eligibility: ServiceAvailability }) => Promise<Session>

  /**
   * Get session by ID
   */
  findById: (sessionId: string) => Promise<Session | null>

  /**
   * Update last activity timestamp
   */
  updateActivity: (sessionId: string) => Promise<Session | null>

  /**
   * Delete a session
   */
  delete: (sessionId: string) => Promise<boolean>

  /**
   * Check if session exists and is not expired
   */
  isValid: (sessionId: string) => Promise<boolean>

  /**
   * Delete expired sessions
   */
  deleteExpired: () => Promise<number>

  /**
   * Get all sessions (for testing)
   */
  findAll: () => Promise<Session[]>

  /**
   * Clear all sessions (for testing)
   */
  clear: () => Promise<void>
}

const SESSION_EXPIRATION_MINUTES = 30

/**
 * Create SessionStore instance
 */
export const createSessionStore = (): SessionStore => {
  const sessions = new Map<string, Session>()

  const createExpirationDate = (fromDate: Date = new Date()): string => {
    const expiresAt = new Date(fromDate)
    expiresAt.setMinutes(expiresAt.getMinutes() + SESSION_EXPIRATION_MINUTES)
    return expiresAt.toISOString()
  }

  return {
    create: async (data) => {
      const now = new Date().toISOString()
      const session: Session = {
        id: randomUUID(),
        postalCode: data.postalCode,
        eligibility: data.eligibility,
        createdAt: now,
        expiresAt: createExpirationDate(),
        lastActivityAt: now
      }
      sessions.set(session.id, session)
      return session
    },

    findById: async (sessionId: string) => {
      const session = sessions.get(sessionId)
      if (!session) return null

      // Check if expired
      if (new Date(session.expiresAt) < new Date()) {
        sessions.delete(sessionId)
        return null
      }

      return session
    },

    updateActivity: async (sessionId: string) => {
      const session = sessions.get(sessionId)
      if (!session) return null

      // Check if expired
      if (new Date(session.expiresAt) < new Date()) {
        sessions.delete(sessionId)
        return null
      }

      const now = new Date()
      const updatedSession: Session = {
        ...session,
        lastActivityAt: now.toISOString(),
        expiresAt: createExpirationDate(now)
      }

      sessions.set(sessionId, updatedSession)
      return updatedSession
    },

    delete: async (sessionId: string) => {
      return sessions.delete(sessionId)
    },

    isValid: async (sessionId: string) => {
      const session = sessions.get(sessionId)
      if (!session) return false

      // Check if expired
      if (new Date(session.expiresAt) < new Date()) {
        sessions.delete(sessionId)
        return false
      }

      return true
    },

    deleteExpired: async () => {
      const now = new Date()
      let count = 0

      for (const [id, session] of sessions.entries()) {
        if (new Date(session.expiresAt) < now) {
          sessions.delete(id)
          count++
        }
      }

      return count
    },

    findAll: async () => {
      return Array.from(sessions.values())
    },

    clear: async () => {
      sessions.clear()
    }
  }
}
