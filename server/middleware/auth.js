import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { User } from '../models/User.js'
import { AppError, asyncHandler } from '../lib/errors.js'

export const authCookieName = 'savorly_session'

export function setSessionCookie(res, userId) {
  const token = jwt.sign({ sub: userId.toString() }, config.jwtSecret, { expiresIn: '7d' })
  res.cookie(authCookieName, token, {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  })
}

export function clearSessionCookie(res) {
  res.clearCookie(authCookieName, {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/',
  })
}

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = req.cookies[authCookieName]
  if (!token) throw new AppError(401, 'Sign in to continue.')

  let payload
  try {
    payload = jwt.verify(token, config.jwtSecret)
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) throw new AppError(401, 'Your session has expired. Sign in again.')
    throw error
  }

  const user = await User.findById(payload.sub)
  if (!user || user.status !== 'active') throw new AppError(401, 'This account is unavailable.')
  req.user = user
  next()
})

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return next(new AppError(403, 'You do not have permission to do that.'))
    next()
  }
}
