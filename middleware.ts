import { NextRequest, NextResponse } from 'next/server'
import { getSessionCookie } from 'better-auth/cookies'

const publicPaths = ['/login', '/offline']
const publicPrefixes = ['/api/auth/', '/api/assetlinks']

function isStatic(pathname: string): boolean {
  return /\.(svg|png|jpg|jpeg|gif|ico|webp|css|js|woff2?|ttf|otf|eot|map|json|xml|txt)$/i.test(pathname)
}

function isExcluded(pathname: string): boolean {
  return (
    pathname.startsWith('/.well-known/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/offline' ||
    publicPrefixes.some((prefix) => pathname.startsWith(prefix)) ||
    isStatic(pathname)
  )
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (publicPaths.includes(pathname) || isExcluded(pathname)) return NextResponse.next()

  const sessionCookie = getSessionCookie(request)
  if (sessionCookie) return NextResponse.next()

  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const login = new URL('/login', request.url)
  login.searchParams.set('callbackUrl', `${pathname}${request.nextUrl.search}`)
  return NextResponse.redirect(login)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|sw.js|robots.txt|sitemap.xml).*)'],
}
