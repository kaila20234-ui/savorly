import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { connectDatabase } from '../db.js'
import { User } from '../models/User.js'

if (!config.managerEmail || !config.managerPassword) {
  throw new Error('Set MANAGER_EMAIL and MANAGER_PASSWORD in .env to create the manager account.')
}

await connectDatabase()
try {
  const email = config.managerEmail.toLowerCase()
  if (await User.exists({ email })) {
    throw new Error('An account already uses MANAGER_EMAIL. Manager bootstrap will not change an existing account.')
  }

  const manager = await User.create({
    name: 'Savorly Manager',
    email,
    role: 'manager',
    passwordHash: await bcrypt.hash(config.managerPassword, 12),
  })
  console.log(`Created manager account ${manager.email}.`)
} finally {
  const mongoose = await import('mongoose')
  await mongoose.default.disconnect()
}
