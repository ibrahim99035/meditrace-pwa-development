import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/api-errors'
import { getPatientCount } from '@/lib/patients'
import { requireApiSession } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await requireApiSession()
    return NextResponse.json({ count: await getPatientCount() }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}
