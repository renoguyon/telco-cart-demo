import { createServer } from './create-server.js'

import { getErrorMessage } from '@/utils/errors.js'

const startServer = async () => {
  const PORT = process.env.APP_PORT || 3030
  const app = await createServer()
  app.listen(PORT, () => {
    console.info(`API listening on port ${PORT}`)
  })
}

;(async () => {
  try {
    await startServer()
  } catch (e) {
    console.error(getErrorMessage(e))
  }
})()
