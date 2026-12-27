import { NextResponse } from 'next/server'
import { clearSessionCookie } from '@/lib/auth'

export async function POST(req: Request) {
  const origin = new URL(req.url).origin

  return NextResponse.redirect(new URL('/login', origin), {
    status: 302,
    headers: {
      'set-cookie': clearSessionCookie(),
    },
  })
}
