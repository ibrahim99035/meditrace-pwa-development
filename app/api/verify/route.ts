import { and, eq, ne } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handleApiError } from '@/lib/api-errors'
import { writeAudit } from '@/lib/audit'
import { seedOrders } from '@/lib/data/patients'
import { db } from '@/lib/db'
import { meditraceOrders, meditraceVerifications } from '@/lib/db/schema'
import { getOrderById } from '@/lib/orders'
import { getPatientByWristbandOrId } from '@/lib/patients'
import { consumeRateLimit, getClientIp } from '@/lib/rate-limit'
import { requireApiRole } from '@/lib/server-auth'
import { allRightsConfirmed, verifyAdministration } from '@/lib/verification'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const verifySchema = z.object({
  wristbandId: z.string().trim().min(1).max(80),
  orderId: z.string().trim().min(1).max(120),
  overrideReason: z.string().trim().max(500).optional(),
  rights: z.record(z.string(), z.boolean()).default({}),
})

export async function POST(request: Request) {
  try {
    const current = await requireApiRole(['admin', 'nurse'])
    if (!(await consumeRateLimit(`verify:${current.user.id}`, 120, 10 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many verification attempts. Wait a few minutes and try again.' }, { status: 429 })
    }

    const input = verifySchema.parse(await request.json())
    const patient = await getPatientByWristbandOrId(input.wristbandId)
    if (!patient) return NextResponse.json({ error: 'No patient matched that code.' }, { status: 404 })

    const order = await getOrderById(input.orderId)
    if (!order) return NextResponse.json({ error: 'That medication order was not found.' }, { status: 404 })

    if (!allRightsConfirmed(input.rights)) {
      return NextResponse.json({ error: 'All six rights must be confirmed before administration.' }, { status: 400 })
    }

    // The client never gets to decide the result. Recompute it from the stored
    // patient and order on every request.
    const result = verifyAdministration({ scannedPatient: patient, order })

    if (result.alerts.includes('WRONG_PATIENT')) {
      return NextResponse.json({ error: 'Wrong patient. Do not administer.', result }, { status: 409 })
    }
    if (result.alerts.includes('ORDER_NOT_PENDING')) {
      return NextResponse.json({ error: 'This order is no longer pending.', result }, { status: 409 })
    }
    if (result.requiresOverrideReason && !input.overrideReason?.trim()) {
      return NextResponse.json({ error: 'An override reason is required for this alert.', result }, { status: 400 })
    }

    // Seed orders never change status, so guard against administering the same
    // order twice by checking what has already been recorded.
    const [alreadyRecorded] = await db
      .select({ id: meditraceVerifications.id })
      .from(meditraceVerifications)
      .where(and(eq(meditraceVerifications.orderId, order.id), ne(meditraceVerifications.result, 'blocked')))
      .limit(1)
    if (alreadyRecorded) {
      return NextResponse.json({ error: 'This order has already been administered.', result }, { status: 409 })
    }

    const verificationId = crypto.randomUUID()
    await db.insert(meditraceVerifications).values({
      id: verificationId,
      userId: current.user.id,
      patientId: patient.id,
      scannedWristband: (patient.wristbandId ?? input.wristbandId).trim().toUpperCase(),
      orderId: order.id,
      result: result.status,
      alertCodes: result.alerts,
      overrideReason: input.overrideReason?.trim() || null,
      rights: input.rights,
    })

    const isSeedOrder = seedOrders.some((candidate) => candidate.id === order.id)
    let orderUpdated = false
    if (!isSeedOrder && result.status !== 'blocked') {
      const rows = await db.update(meditraceOrders).set({ status: 'administered' }).where(eq(meditraceOrders.id, order.id)).returning({ id: meditraceOrders.id })
      orderUpdated = rows.length > 0
    }

    await writeAudit({ userId: current.user.id, action: 'verify', entity: 'verification', entityId: verificationId, ip: getClientIp(request) })

    return NextResponse.json({ result, verificationId, orderUpdated }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}
