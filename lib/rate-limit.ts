import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { meditraceRateLimits } from '@/lib/db/schema'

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

export function getRequestAddress(request: Request) {
  return request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'unknown'
}
