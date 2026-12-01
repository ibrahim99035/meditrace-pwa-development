import { lt, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { meditraceRateLimits } from '@/lib/db/schema'

export type RateLimitRule = {
  key: string
  maximum: number
  windowMs: number
}

export async function consumeRateLimit(key: string, maximum: number, windowMs: number) {
  const now = new Date()
  const windowThreshold = new Date(now.getTime() - windowMs)
  const [result] = await db
    .insert(meditraceRateLimits)
    .values({ key, hits: 1, windowStart: now })
    .onConflictDoUpdate({
      target: meditraceRateLimits.key,
      set: {
        hits: sql`CASE WHEN ${meditraceRateLimits.windowStart} <= ${windowThreshold} THEN 1 ELSE ${meditraceRateLimits.hits} + 1 END`,
        windowStart: sql`CASE WHEN ${meditraceRateLimits.windowStart} <= ${windowThreshold} THEN ${now} ELSE ${meditraceRateLimits.windowStart} END`,
      },
    })
    .returning({ hits: meditraceRateLimits.hits })
  return (result?.hits ?? maximum + 1) <= maximum
}

/** Consumes every key. Returns false if any rule is over its limit. */
export async function consumeRateLimitMulti(rules: RateLimitRule[]): Promise<boolean> {
  let allowed = true
  for (const rule of rules) {
    const ok = await consumeRateLimit(rule.key, rule.maximum, rule.windowMs)
    if (!ok) allowed = false
  }
  return allowed
}

export function getClientIp(request: Request): string {
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  const forwarded = request.headers.get('x-forwarded-for')
  const first = forwarded?.split(',')[0]?.trim()
  if (first) return first
  return request.headers.get('cf-connecting-ip')?.trim() || 'unknown'
}

/** Backwards-compatible alias used by the auth route. */
export function getRequestAddress(request: Request): string {
  return getClientIp(request)
}

export async function purgeExpiredRateLimits(olderThanMs = 24 * 60 * 60 * 1000) {
  const threshold = new Date(Date.now() - olderThanMs)
  const deleted = await db.delete(meditraceRateLimits).where(lt(meditraceRateLimits.windowStart, threshold)).returning({ key: meditraceRateLimits.key })
  return deleted.length
}
