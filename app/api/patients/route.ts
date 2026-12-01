import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/api-errors'
import { writeAudit } from '@/lib/audit'
import { createPatient, listPatientSummaries } from '@/lib/patients'
import { patientInputSchema } from '@/lib/patient-schema'
import { consumeRateLimit, getClientIp } from '@/lib/rate-limit'
import { requireApiRole, requireApiSession } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await requireApiSession()
    const { items } = await listPatientSummaries({ page: 1, pageSize: 500 })
    return NextResponse.json(items, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(request: Request) {
  try {
    const current = await requireApiRole(['admin', 'nurse'])
    if (!(await consumeRateLimit(`patient-create:${current.user.id}`, 20, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many patient records were submitted. Try again later.' }, { status: 429 })
    }
    const payload = patientInputSchema.parse(await request.json())
    const patient = await createPatient(payload, current.user.id)
    await writeAudit({ userId: current.user.id, action: 'create', entity: 'patient', entityId: patient.id, ip: getClientIp(request) })
    return NextResponse.json(patient, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}
