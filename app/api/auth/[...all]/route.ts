import { createHash } from 'node:crypto'
import { toNextJsHandler } from 'better-auth/next-js'
import { auth } from '@/lib/auth'
import { consumeRateLimitMulti, getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

const handlers = toNextJsHandler(auth)
export const GET = handlers.GET

export async function POST(request: Request) {
  const pathname = new URL(request.url).pathname
  if (pathname.endsWith('/sign-in/email')) {
    const ip = getClientIp(request)
    let emailKey: string | null = null
    try {
      const body = await request.clone().json() as { email?: unknown }
      if (typeof body.email === 'string' && body.email.trim()) {
        const digest = createHash('sha256').update(body.email.trim().toLowerCase()).digest('hex')
        emailKey = `login:email:${digest}`
      }
    } catch {
      // Let Better Auth return its normal validation error.
    }

    const allowed = await consumeRateLimitMulti([
      { key: `login:ip:${ip}`, maximum: 8, windowMs: 15 * 60 * 1000 },
      ...(emailKey ? [{ key: emailKey, maximum: 5, windowMs: 15 * 60 * 1000 }] : []),
    ])
    if (!allowed) return Response.json({ message: 'Too many attempts. Wait a few minutes and try again.' }, { status: 429 })
  }
  return handlers.POST(request)
}
