import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handleApiError } from '@/lib/api-errors'
import { writeAudit } from '@/lib/audit'
import { createOrder, getOrderById, getOrdersForPatient } from '@/lib/orders'
import { consumeRateLimit, getClientIp } from '@/lib/rate-limit'
import { requireApiRole, requireApiSession } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const createOrderSchema = z.object({
  patientId: z.string().trim().min(1).max(80),
  drugName: z.string().trim().min(1).max(160),
  dose: z.string().trim().min(1).max(80),
  route: z.string().trim().max(40).optional(),
  frequency: z.string().trim().min(1).max(120),
  scheduledTime: z.string().datetime().optional(),
  prescriber: z.string().trim().max(120).optional(),
})

export async function GET(request: Request) {
  try {
    await requireApiSession()
    const params = new URL(request.url).searchParams
    const id = params.get('id')?.trim()
    if (id) {
      const order = await getOrderById(id)
      if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 })
      return NextResponse.json(order, { headers: { 'Cache-Control': 'private, no-store' } })
    }
    const patientId = params.get('patientId')?.trim()
    if (!patientId) return NextResponse.json({ error: 'patientId is required.' }, { status: 400 })
    return NextResponse.json(await getOrdersForPatient(patientId), { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(request: Request) {
  try {
    const current = await requireApiRole(['admin', 'nurse'])
    if (!(await consumeRateLimit(`order-create:${current.user.id}`, 60, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many order changes. Try again later.' }, { status: 429 })
    }
    const input = createOrderSchema.parse(await request.json())
    const order = await createOrder(input, current.user.id)
    await writeAudit({ userId: current.user.id, action: 'create', entity: 'order', entityId: order.id, ip: getClientIp(request) })
    return NextResponse.json(order, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return handleApiError(error)
  }
}
