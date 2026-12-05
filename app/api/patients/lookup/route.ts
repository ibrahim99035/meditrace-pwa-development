import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/api-errors'
import { getPatientSummaryById, getPatientSummaryByWristband, searchPatientLookup } from '@/lib/patients'
import { requireApiSession } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    await requireApiSession()
    const params = new URL(request.url).searchParams
    const id = params.get('id')?.trim()
    if (id) {
      const patient = await getPatientSummaryById(id)
      if (!patient) return NextResponse.json({ error: 'No patient matched that ID.' }, { status: 404 })
      return NextResponse.json(patient, { headers: { 'Cache-Control': 'private, no-store' } })
    }
    const wristband = params.get('wristband')?.trim()
    if (wristband) {
      const patient = await getPatientSummaryByWristband(wristband)
      if (!patient) return NextResponse.json({ error: 'No patient matched that wristband.' }, { status: 404 })
      return NextResponse.json(patient, { headers: { 'Cache-Control': 'private, no-store' } })
    }
    const q = params.get('q')?.trim() ?? ''
    return NextResponse.json(await searchPatientLookup(q), { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}
