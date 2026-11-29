import { NextRequest, NextResponse } from 'next/server'

const publicPaths = ['/login', '/offline']
const publicPrefixes = ['/api/auth/']

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (publicPaths.includes(pathname) || publicPrefixes.some((prefix) => pathname.startsWith(prefix))) return NextResponse.next()

  const hasSession = Boolean(
    request.cookies.get('better-auth.session_token')?.value ||
    request.cookies.get('__Secure-better-auth.session_token')?.value ||
    request.cookies.get('better-auth.session_data')?.value,
  )
  if (hasSession) return NextResponse.next()
  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const login = new URL('/login', request.url)
  login.searchParams.set('callbackUrl', `${pathname}${search}`)
  return NextResponse.redirect(login)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|sw.js|robots.txt|sitemap.xml).*)'],
}
