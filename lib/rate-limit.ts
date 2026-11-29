import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { meditraceRateLimits } from '@/lib/db/schema'

export async function consumeRateLimit(key: string, maximum: number, windowMs: number) {
  const now = new Date()
  const resetAt = new Date(now.getTime() + windowMs)
  const [result] = await db
    .insert(meditraceRateLimits)
    .values({ key, count: 1, resetAt })
    .onConflictDoUpdate({
      target: meditraceRateLimits.key,
      set: {
        count: sql`CASE WHEN ${meditraceRateLimits.resetAt} <= ${now} THEN 1 ELSE ${meditraceRateLimits.count} + 1 END`,
        resetAt: sql`CASE WHEN ${meditraceRateLimits.resetAt} <= ${now} THEN ${resetAt} ELSE ${meditraceRateLimits.resetAt} END`,
      },
    })
    .returning({ count: meditraceRateLimits.count })
  return (result?.count ?? maximum + 1) <= maximum
}

export function getRequestAddress(request: Request) {
  return request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'unknown'
}
