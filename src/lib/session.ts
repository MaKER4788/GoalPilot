import { cookies } from 'next/headers'
import { db } from './db'
import { getTokenFromCookie, verifyToken } from './auth'

export async function getCurrentUser() {
  const cookieStore = await cookies()
  const token = getTokenFromCookie(
    cookieStore.get('goalpilot_session')?.value,
  )
  if (!token) return null

  const userId = verifyToken(token)
  if (!userId) return null

  const user = await db.user.findUnique({ where: { id: userId } })
  return user
}
