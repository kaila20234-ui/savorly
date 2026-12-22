import app from './app.js'
import { config } from './config.js'
import { connectDatabase } from './db.js'
import mongoose from 'mongoose'
import { expirePendingOrders } from './lib/order-payments.js'

async function connectDatabaseWithRetry() {
  while (true) {
    try {
      await connectDatabase()
      return
    } catch (error) {
      if (error?.name !== 'MongooseServerSelectionError') throw error
      console.error(`MongoDB is unavailable: ${error.message}. Retrying in 5 seconds.`)
      await new Promise((resolve) => setTimeout(resolve, 5000))
    }
  }
}

await connectDatabaseWithRetry()

const paymentExpiryTimer = setInterval(() => {
  expirePendingOrders().catch((error) => console.error('Failed to expire pending Paystack orders.', error))
}, 60 * 1000)
paymentExpiryTimer.unref()

const server = app.listen(config.port, () => {
  console.log(`Savorly API listening on http://localhost:${config.port}`)
})

async function shutdown(signal) {
  console.log(`${signal} received; closing API server.`)
  server.close(async (error) => {
    if (error) {
      console.error('Failed to close the API server cleanly.', error)
      process.exitCode = 1
    }
    await mongoose.disconnect()
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
