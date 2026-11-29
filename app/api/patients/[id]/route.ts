import { NextResponse } from 'next/server'
import { z } from 'zod'
import { deletePatient, updatePatient } from '@/lib/patients'
import { patientInputSchema } from '@/lib/patient-schema'
import { requireApiRole } from '@/lib/server-auth'
import { consumeRateLimit } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

async function authorize() {
  try {
    return await requireApiRole(['admin'])
  } catch (error) {
    throw new Error(error instanceof Error && error.message === 'FORBIDDEN' ? 'FORBIDDEN' : 'UNAUTHORIZED')
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const current = await authorize()
    if (!(await consumeRateLimit(`patient-edit:${current.user.id}`, 30, 60 * 60 * 1000))) return NextResponse.json({ error: 'Too many patient changes. Try again later.' }, { status: 429 })
    const { id } = await params
    const input = patientInputSchema.parse(await request.json())
    const patient = await updatePatient(id, input)
    if (!patient) return NextResponse.json({ error: 'Patient not found.' }, { status: 404 })
    return NextResponse.json(patient, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const status = error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : error instanceof Error && error.message === 'FORBIDDEN' ? 403 : error instanceof Error && error.message === 'SEED_PATIENT_READ_ONLY' ? 409 : error instanceof z.ZodError ? 400 : 500
    return NextResponse.json({ error: status === 500 ? 'The patient could not be updated.' : 'The request could not be completed.' }, { status })
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const current = await authorize()
    if (!(await consumeRateLimit(`patient-delete:${current.user.id}`, 30, 60 * 60 * 1000))) return NextResponse.json({ error: 'Too many patient changes. Try again later.' }, { status: 429 })
    const { id } = await params
    const deleted = await deletePatient(id)
    if (!deleted) return NextResponse.json({ error: 'Patient not found.' }, { status: 404 })
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const status = error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : error instanceof Error && error.message === 'FORBIDDEN' ? 403 : error instanceof Error && error.message === 'SEED_PATIENT_READ_ONLY' ? 409 : 500
    return NextResponse.json({ error: 'The request could not be completed.' }, { status })
  }
}
