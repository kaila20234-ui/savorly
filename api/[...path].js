import app from '../server/app.js'
import { connectDatabase } from '../server/db.js'

export default async function handler(req, res) {
  try {
    await connectDatabase()
  } catch (error) {
    console.error('Unable to connect to MongoDB.', error.message)
    return res.status(503).json({ error: 'The service is temporarily unavailable. Please try again later.' })
  }
  return app(req, res)
}
