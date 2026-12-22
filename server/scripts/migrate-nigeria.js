import mongoose from 'mongoose'
import { connectDatabase } from '../db.js'
import { Store } from '../models/Store.js'

await connectDatabase()
try {
  const result = await Store.updateMany({ country: { $ne: 'NG' } }, { $set: { country: 'NG' } })
  console.log(`Updated ${result.modifiedCount} seller store(s) to country NG. Listing amounts were not changed.`)
} finally {
  await mongoose.disconnect()
}
