import { toNextJsHandler } from 'better-auth/next-js'
import { auth } from '@/lib/auth'
import { consumeRateLimit, getRequestAddress } from '@/lib/rate-limit'

const handlers = toNextJsHandler(auth)
export const GET = handlers.GET

export async function POST(request: Request) {
  const pathname = new URL(request.url).pathname
  if (pathname.endsWith('/sign-in/email')) {
    const allowed = await consumeRateLimit(`login:${getRequestAddress(request)}`, 8, 15 * 60 * 1000)
    if (!allowed) return Response.json({ message: 'Too many attempts. Wait a few minutes and try again.' }, { status: 429 })
  }
  return handlers.POST(request)
}
