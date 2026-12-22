import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { connectDatabase } from '../db.js'
import { User } from '../models/User.js'

if (!config.adminEmail || !config.adminPassword) {
  throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env to create the first admin account.')
}

await connectDatabase()
try {
  const email = config.adminEmail.toLowerCase()
  const existing = await User.findOne({ email })
  if (existing) {
    throw new Error('An account already uses ADMIN_EMAIL. Admin bootstrap will not change an existing account.')
  }

  const user = await User.create({
    name: 'Savorly Admin',
    email,
    role: 'admin',
    passwordHash: await bcrypt.hash(config.adminPassword, 12),
  })
  console.log(`Created admin account ${user.email}.`)
} finally {
  const mongoose = await import('mongoose')
  await mongoose.default.disconnect()
}
