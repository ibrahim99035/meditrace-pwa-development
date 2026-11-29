import { NextResponse } from 'next/server'
import { createPatient, getNewPatients } from '@/lib/patients'
import { patientInputSchema } from '@/lib/patient-schema'
import { requireApiRole, requireApiSession } from '@/lib/server-auth'
import { consumeRateLimit } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await requireApiSession()
    return NextResponse.json(await getNewPatients(), { headers: { 'Cache-Control': 'private, no-store' } })
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
  }
}

export async function POST(request: Request) {
  let current
  try {
    current = await requireApiRole(['admin', 'nurse'])
  } catch (error) {
    const status = error instanceof Error && error.message === 'FORBIDDEN' ? 403 : 401
    return NextResponse.json({ error: status === 401 ? 'Unauthorized' : 'Forbidden' }, { status })
  }
  const allowed = await consumeRateLimit(`patient-create:${current.user.id}`, 20, 60 * 60 * 1000)
  if (!allowed) return NextResponse.json({ error: 'Too many patient records were submitted. Try again later.' }, { status: 429 })
  try {
    const payload = patientInputSchema.parse(await request.json())
    const patient = await createPatient(payload, current.user.id)
    return NextResponse.json(patient, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'PATIENT_LIMIT') return NextResponse.json({ error: 'The database patient limit of 500 has been reached.' }, { status: 409 })
    if (error instanceof Error && error.name === 'ZodError') return NextResponse.json({ error: 'Check the patient details and try again.' }, { status: 400 })
    return NextResponse.json({ error: 'The patient could not be saved.' }, { status: 500 })
  }
}
