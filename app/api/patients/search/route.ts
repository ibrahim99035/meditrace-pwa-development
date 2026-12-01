import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/api-errors'
import { listPatientSummaries } from '@/lib/patients'
import { requireApiSession } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    await requireApiSession()
    const params = new URL(request.url).searchParams
    const result = await listPatientSummaries({
      q: params.get('q') ?? undefined,
      status: params.get('status') ?? undefined,
      blood: params.get('blood') ?? undefined,
      department: params.get('department') ?? undefined,
      page: Number(params.get('page') ?? 1) || 1,
      pageSize: Number(params.get('pageSize') ?? 20) || 20,
    })
    return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}
