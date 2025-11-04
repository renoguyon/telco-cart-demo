import dotenv from 'dotenv'
import { createApp } from 'dotpress'
import type { Express } from 'express'

dotenv.config()

import './http/routes.js'

let app: Express | null = null

export const createServer = async (): Promise<Express> => {
  if (!app) {
    app = await createApp({
      enableHttpLogging: true,
      isDev: process.env.APP_ENV === 'local',
      cors: {
        origin: '*',
        credentials: true,
        allowedHeaders: ['Content-Type', 'Authorization', 'x-session-id'],
        exposedHeaders: ['Content-Length', 'Content-Type'],
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']
      }
    })
  }
  return app
}
