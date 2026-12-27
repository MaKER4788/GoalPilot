import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { signToken, serializeSession } from '@/lib/auth'

const DEMO_EMAIL = 'demo@goalpilot.local'
const DEMO_NAME = 'Demo User'

export async function POST(req: Request) {
  let user = await db.user.findUnique({ where: { email: DEMO_EMAIL } })
  if (!user) {
    user = await db.user.create({
      data: { email: DEMO_EMAIL, name: DEMO_NAME },
    })
    await db.auditEvent.create({
      data: {
        userId: user.id,
        eventType: 'USER_CREATED',
        metadata: { source: 'demo-login' },
      },
    })
  }

  const token = signToken(user.id)

  const origin = new URL(req.url).origin

  return NextResponse.redirect(new URL('/dashboard', origin), {
    status: 302,
    headers: {
      'set-cookie': serializeSession(token),
    },
  })
}
