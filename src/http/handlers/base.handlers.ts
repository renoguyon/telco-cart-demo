import { defineRoute } from 'dotpress'

defineRoute({
  path: '/',
  method: 'get',
  handler: async () => {
    return { message: 'Server running' }
  }
})

defineRoute({
  path: '/health',
  method: 'get',
  handler: async () => {
    return { status: 'healthy' }
  }
})
