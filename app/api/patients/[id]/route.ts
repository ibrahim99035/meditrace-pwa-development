import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/api-errors'
import { writeAudit } from '@/lib/audit'
import { deletePatient, updatePatient } from '@/lib/patients'
import { patientInputSchema } from '@/lib/patient-schema'
import { consumeRateLimit, getClientIp } from '@/lib/rate-limit'
import { requireApiRole } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const current = await requireApiRole(['admin', 'nurse'])
    if (!(await consumeRateLimit(`patient-edit:${current.user.id}`, 30, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many patient changes. Try again later.' }, { status: 429 })
    }
    const { id } = await params
    const input = patientInputSchema.parse(await request.json())
    const patient = await updatePatient(id, input, current.user.id)
    if (!patient) return NextResponse.json({ error: 'Patient not found.' }, { status: 404 })
    await writeAudit({ userId: current.user.id, action: 'update', entity: 'patient', entityId: id, ip: getClientIp(request) })
    return NextResponse.json(patient, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const current = await requireApiRole(['admin', 'nurse'])
    if (!(await consumeRateLimit(`patient-delete:${current.user.id}`, 30, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many patient changes. Try again later.' }, { status: 429 })
    }
    const { id } = await params
    const deleted = await deletePatient(id)
    if (!deleted) return NextResponse.json({ error: 'Patient not found.' }, { status: 404 })
    await writeAudit({ userId: current.user.id, action: 'delete', entity: 'patient', entityId: id, ip: getClientIp(request) })
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}
