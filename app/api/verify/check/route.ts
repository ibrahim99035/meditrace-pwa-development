import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handleApiError } from '@/lib/api-errors'
import { getOrderById } from '@/lib/orders'
import { getPatientByWristbandOrId } from '@/lib/patients'
import { consumeRateLimit } from '@/lib/rate-limit'
import { requireApiRole } from '@/lib/server-auth'
import { verifyAdministration } from '@/lib/verification'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const checkSchema = z.object({
  wristbandId: z.string().trim().min(1).max(80),
  orderId: z.string().trim().min(1).max(120),
})

/**
 * Read-only check. Computes the alert result without recording anything or
 * requiring the six rights, so the nurse can review before confirming.
 */
export async function POST(request: Request) {
  try {
    const current = await requireApiRole(['admin', 'nurse'])
    if (!(await consumeRateLimit(`verify-check:${current.user.id}`, 240, 10 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many checks. Wait a moment and try again.' }, { status: 429 })
    }

    const input = checkSchema.parse(await request.json())
    const patient = await getPatientByWristbandOrId(input.wristbandId)
    if (!patient) return NextResponse.json({ error: 'No patient matched that code.' }, { status: 404 })

    const order = await getOrderById(input.orderId)
    if (!order) return NextResponse.json({ error: 'That medication order was not found.' }, { status: 404 })

    const result = verifyAdministration({ scannedPatient: patient, order })
    return NextResponse.json({ result }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}
