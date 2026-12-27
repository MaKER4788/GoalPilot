import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Paths handled entirely by Next.js UI rendering. Session cookie presence is
// checked here; cryptographic verification happens inside route handlers and
// server components (Node runtime) where Prisma and jsonwebtoken are available.
const UI_PROTECTED_PREFIXES = ['/dashboard', '/goals']
const UI_PUBLIC_PATHS = ['/login']

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (UI_PUBLIC_PATHS.includes(pathname)) {
    return NextResponse.next()
  }

  const isProtectedUI = UI_PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  )

  if (!isProtectedUI) {
    return NextResponse.next()
  }

  const token = request.cookies.get('goalpilot_session')?.value

  if (!token) {
    const url = new URL('/login', request.url)
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/dashboard/:path*', '/goals/:path*', '/login'],
}
