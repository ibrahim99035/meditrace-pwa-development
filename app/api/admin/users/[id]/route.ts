import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { requireApiRole } from '@/lib/server-auth'
import { consumeRateLimit } from '@/lib/rate-limit'

export const runtime = 'nodejs'
const roleSchema = z.object({ role: z.enum(['admin', 'nurse']) })

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const current = await requireApiRole(['admin'])
    if (!(await consumeRateLimit(`user-manage:${current.user.id}`, 30, 60 * 60 * 1000))) return NextResponse.json({ error: 'Too many account changes. Try again later.' }, { status: 429 })
    const { id } = await params
    const { role } = roleSchema.parse(await request.json())
    if (id === current.user.id && role !== 'admin') return NextResponse.json({ error: 'You cannot remove your own admin role.' }, { status: 409 })
    const rows = await db.update(user).set({ role, updatedAt: new Date() }).where(eq(user.id, id)).returning({ id: user.id, email: user.email, name: user.name, role: user.role })
    if (!rows.length) return NextResponse.json({ error: 'User not found.' }, { status: 404 })
    return NextResponse.json(rows[0], { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const status = error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : error instanceof Error && error.message === 'FORBIDDEN' ? 403 : error instanceof z.ZodError ? 400 : 500
    return NextResponse.json({ error: 'The request could not be completed.' }, { status })
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const current = await requireApiRole(['admin'])
    if (!(await consumeRateLimit(`user-manage:${current.user.id}`, 30, 60 * 60 * 1000))) return NextResponse.json({ error: 'Too many account changes. Try again later.' }, { status: 429 })
    const { id } = await params
    if (id === current.user.id) return NextResponse.json({ error: 'You cannot delete your own account.' }, { status: 409 })
    const rows = await db.delete(user).where(eq(user.id, id)).returning({ id: user.id })
    if (!rows.length) return NextResponse.json({ error: 'User not found.' }, { status: 404 })
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const status = error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : error instanceof Error && error.message === 'FORBIDDEN' ? 403 : 500
    return NextResponse.json({ error: 'The request could not be completed.' }, { status })
  }
}
