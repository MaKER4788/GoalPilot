import { sign, verify, type JwtPayload } from 'jsonwebtoken'
import { parseCookie } from 'cookie'

const SECRET: string = (() => {
  const value = process.env.JWT_SECRET
  if (!value) throw new Error('JWT_SECRET environment variable is required')
  return value
})()

export const SESSION_COOKIE = 'goalpilot_session'
export const SESSION_MAX_AGE = 7 * 24 * 60 * 60 // 7 days

type SessionPayload = { userId: string }

export function signToken(userId: string): string {
  return sign({ userId }, SECRET, { expiresIn: SESSION_MAX_AGE, subject: userId })
}

export function verifyToken(token: string): string | null {
  try {
    const payload = verify(token, SECRET) as unknown as JwtPayload & SessionPayload
    return payload.userId ?? null
  } catch {
    return null
  }
}

export function serializeSession(token: string): string {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_MAX_AGE}`,
  ]
  if (process.env.NODE_ENV === 'production') parts.push('Secure')
  return parts.join('; ')
}

export function clearSessionCookie(): string {
  const parts = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ]
  if (process.env.NODE_ENV === 'production') parts.push('Secure')
  return parts.join('; ')
}

export function getTokenFromCookie(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) return null
  return parseCookie(cookieHeader)[SESSION_COOKIE] ?? null
}
