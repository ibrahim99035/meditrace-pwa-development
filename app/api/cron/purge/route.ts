import { lt } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { meditraceAuditLog } from '@/lib/db/schema'
import { purgeExpiredRateLimits } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const header = request.headers.get('authorization') ?? ''
  return header === `Bearer ${secret}`
}

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: 'CRON_SECRET is not configured.' }, { status: 503 })
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const rateLimits = await purgeExpiredRateLimits()
  const auditThreshold = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
  const auditRows = await db.delete(meditraceAuditLog).where(lt(meditraceAuditLog.createdAt, auditThreshold)).returning({ id: meditraceAuditLog.id })

  return NextResponse.json({ ok: true, purged: { rateLimits, auditRows: auditRows.length } }, { headers: { 'Cache-Control': 'no-store' } })
}
