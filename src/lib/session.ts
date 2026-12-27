import { cookies } from 'next/headers'
import { db } from './db'
import { verifyToken } from './auth'

export async function getCurrentUser() {
  const cookieStore = await cookies()
  // cookieStore.get(...).value already returns the bare token string; do not
  // pass it through getTokenFromCookie, which expects a full Cookie header
  // and parses it looking for 'goalpilot_session=...'.
  const token = cookieStore.get('goalpilot_session')?.value
  if (!token) return null

  const userId = verifyToken(token)
  if (!userId) return null

  const user = await db.user.findUnique({ where: { id: userId } })
  return user
}
