import { createHmac, timingSafeEqual } from 'node:crypto'
import { AppError } from '../lib/errors.js'
import { config } from '../config.js'

let missingKeyWarningLogged = false

export function requirePaystackKey() {
  if (!config.paystackSecretKey) {
    if (!missingKeyWarningLogged) {
      console.warn('Paystack is not configured. Set PAYSTACK_SECRET_KEY in the local .env file to enable payments.')
      missingKeyWarningLogged = true
    }
    throw new AppError(503, 'Payments are temporarily unavailable. Please try again later or contact support.')
  }
  return config.paystackSecretKey
}

export async function paystackRequest(path, { method = 'GET', body } = {}) {
  const secretKey = requirePaystackKey()
  const response = await fetch(`https://api.paystack.co${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000),
  })

  let payload
  try {
    payload = await response.json()
  } catch (error) {
    if (error instanceof SyntaxError) throw new AppError(502, 'Paystack returned an invalid response.')
    throw error
  }
  if (!payload || typeof payload !== 'object' || !response.ok || payload.status !== true) {
    throw new AppError(502, 'The payment provider could not complete this request. Please try again later or contact support.')
  }
  return payload.data
}

export function hasValidPaystackSignature(rawBody, signature, secretKey) {
  if (!signature || !secretKey || !/^[a-f\d]{128}$/i.test(signature)) return false
  const expected = createHmac('sha512', secretKey).update(rawBody).digest()
  let actual
  try {
    actual = Buffer.from(signature, 'hex')
  } catch {
    return false
  }
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export function getPaystackEventKey(data = {}) {
  if (!data || typeof data !== 'object') return ''
  const key = data.id
    ?? data.reference
    ?? data.subscription_code
    ?? data.code
    ?? data.invoice_code
    ?? data.invoice?.id
  return key === undefined || key === null ? '' : String(key).trim()
}
