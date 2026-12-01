import { desc } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/api-errors'
import { db } from '@/lib/db'
import { meditraceVerifications } from '@/lib/db/schema'
import { requireApiSession } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await requireApiSession()
    const rows = await db.select().from(meditraceVerifications).orderBy(desc(meditraceVerifications.createdAt)).limit(25)
    return NextResponse.json(rows, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}
