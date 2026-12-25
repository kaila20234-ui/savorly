import mongoose from 'mongoose'
import { config } from './config.js'

const cacheKey = '__savorlyMongooseConnection'
const connectionCache = globalThis[cacheKey] || (globalThis[cacheKey] = { promise: null })

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return mongoose.connection
  if (mongoose.connection.readyState === 0) connectionCache.promise = null
  if (!connectionCache.promise) {
    connectionCache.promise = mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 })
      .then(() => mongoose.connection)
      .catch((error) => {
        connectionCache.promise = null
        throw error
      })
  }
  return connectionCache.promise
}
