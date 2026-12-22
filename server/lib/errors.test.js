import test from 'node:test'
import assert from 'node:assert/strict'
import { AppError, errorHandler } from './errors.js'

function runErrorHandler(error) {
  const result = { status: 200, body: null }
  const response = {
    status(status) {
      result.status = status
      return this
    },
    json(body) {
      result.body = body
      return this
    },
  }
  errorHandler(error, {}, response, () => {})
  return result
}

test('preserves deliberate user-facing errors without returning their stack', () => {
  const result = runErrorHandler(new AppError(409, 'This order is no longer available.'))
  assert.equal(result.status, 409)
  assert.deepEqual(result.body, { error: 'This order is no longer available.' })
})

test('replaces stack-like application messages with a safe response', () => {
  const error = new AppError(500, 'TypeError: secret failure\n    at handler (server/routes/private.js:12:3)')
  const result = runErrorHandler(error)
  assert.equal(result.status, 500)
  assert.deepEqual(result.body, { error: 'The service is temporarily unavailable. Please try again later.' })
})

test('returns a generic server response and never includes the unexpected error stack', () => {
  const error = new Error('database connection includes private details')
  const originalConsoleError = console.error
  let result
  console.error = () => {}
  try {
    result = runErrorHandler(error)
  } finally {
    console.error = originalConsoleError
  }
  assert.equal(result.status, 500)
  assert.deepEqual(result.body, { error: 'An unexpected server error occurred.' })
  assert.equal(JSON.stringify(result.body).includes(error.stack), false)
})

test('does not expose schema or database validation details', () => {
  const zodError = Object.assign(new Error('Invalid request'), {
    name: 'ZodError',
    issues: [{ path: ['password'], message: 'Sensitive validation detail' }],
  })
  assert.deepEqual(runErrorHandler(zodError).body, {
    error: 'Invalid request. Check the submitted information and try again.',
  })

  const mongooseError = Object.assign(new Error('Validation failed'), {
    name: 'ValidationError',
    errors: { email: { message: 'Sensitive database validation detail' } },
  })
  assert.deepEqual(runErrorHandler(mongooseError).body, {
    error: 'Invalid data. Check the submitted information and try again.',
  })
})
