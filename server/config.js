import 'dotenv/config'
import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_ORIGIN: z.string().url().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/savorly'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  PAYSTACK_SECRET_KEY: z.string().optional().default(''),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  CRON_SECRET: z.string().min(32).optional().or(z.literal('')),
  SMTP_URL: z.union([z.string().url(), z.literal('')]).default(''),
  SUPPORT_FROM_EMAIL: z.union([z.string().email(), z.literal('')]).default(''),
  MARKETPLACE_FEE_BPS: z.coerce.number().int().min(0).max(3000).default(1000),
  ADMIN_EMAIL: z.string().email().optional().or(z.literal('')),
  ADMIN_PASSWORD: z.string().min(12).optional().or(z.literal('')),
  MANAGER_EMAIL: z.string().email().optional().or(z.literal('')),
  MANAGER_PASSWORD: z.string().min(12).optional().or(z.literal('')),
})

const parsed = schema.safeParse(process.env)

if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')
  throw new Error(`Invalid server configuration: ${issues}. Copy .env.example to .env and set the required values.`)
}

export const config = {
  nodeEnv: parsed.data.NODE_ENV,
  port: parsed.data.API_PORT,
  appOrigin: parsed.data.APP_ORIGIN,
  mongoUri: parsed.data.MONGODB_URI,
  jwtSecret: parsed.data.JWT_SECRET,
  paystackSecretKey: parsed.data.PAYSTACK_SECRET_KEY,
  cloudinaryCloudName: parsed.data.CLOUDINARY_CLOUD_NAME,
  cloudinaryApiKey: parsed.data.CLOUDINARY_API_KEY,
  cloudinaryApiSecret: parsed.data.CLOUDINARY_API_SECRET,
  cronSecret: parsed.data.CRON_SECRET,
  smtpUrl: parsed.data.SMTP_URL,
  supportFromEmail: parsed.data.SUPPORT_FROM_EMAIL,
  supportEmailEnabled: Boolean(parsed.data.SMTP_URL && parsed.data.SUPPORT_FROM_EMAIL),
  marketplaceFeeBps: parsed.data.MARKETPLACE_FEE_BPS,
  adminEmail: parsed.data.ADMIN_EMAIL,
  adminPassword: parsed.data.ADMIN_PASSWORD,
  managerEmail: parsed.data.MANAGER_EMAIL,
  managerPassword: parsed.data.MANAGER_PASSWORD,
}
