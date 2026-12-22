export class AppError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

function publicErrorMessage(error) {
  const message = error?.message
  if (typeof message !== 'string' || !message.trim() || message.length > 300) return ''
  if (/(?:^|\n)\s*at\s+[\w.$]+\s*\(|^(?:Error|TypeError|ReferenceError|SyntaxError|RangeError|ValidationError|CastError|Mongo\w*Error)\b|(?:node_modules|server)[\\/][^\s:]+:\d+/i.test(message)) {
    return ''
  }
  return message.trim()
}

export function notFound(_req, res) {
  res.status(404).json({ error: 'Route not found.' })
}

export function errorHandler(error, _req, res, _next) {
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request body exceeds the allowed size.' })
  }
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request could not be read. Check the submitted information and try again.' })
  }
  if (error instanceof AppError) {
    const message = publicErrorMessage(error)
    return res.status(error.status).json({
      error: message || (error.status >= 500
        ? 'The service is temporarily unavailable. Please try again later.'
        : 'The request could not be completed. Please try again.'),
    })
  }
  if (error?.name === 'ZodError') {
    return res.status(400).json({ error: 'Invalid request. Check the submitted information and try again.' })
  }
  if (error?.name === 'ValidationError') {
    return res.status(400).json({ error: 'Invalid data. Check the submitted information and try again.' })
  }
  if (error?.code === 11000) {
    return res.status(409).json({ error: 'A record with that value already exists.' })
  }
  if (error?.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid identifier.' })
  }
  console.error(error)
  return res.status(500).json({ error: 'An unexpected server error occurred.' })
}
