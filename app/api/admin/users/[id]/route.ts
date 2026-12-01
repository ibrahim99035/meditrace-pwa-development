import { eq, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { requireApiRole } from '@/lib/server-auth'
import { consumeRateLimit } from '@/lib/rate-limit'
import { countAdmins } from '@/lib/users'
import { handleApiError } from '@/lib/api-errors'

export const runtime = 'nodejs'
const roleSchema = z.object({ role: z.enum(['admin', 'nurse']) })

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const current = await requireApiRole(['admin'])
    if (!(await consumeRateLimit(`user-manage:${current.user.id}`, 30, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many account changes. Try again later.' }, { status: 429 })
    }
    const { id } = await params
    const { role } = roleSchema.parse(await request.json())
    if (id === current.user.id && role !== 'admin') {
      return NextResponse.json({ error: 'You cannot remove your own admin role.' }, { status: 409 })
    }

    await db.transaction(async (tx) => {
      // Advisory lock prevents two concurrent demotions from both succeeding
      // when only one admin remains.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(723018)`)
      const adminCount = await countAdmins()
      const target = await tx.select({ id: user.id, role: user.role }).from(user).where(eq(user.id, id)).limit(1)
      if (!target.length) throw new Error('USER_NOT_FOUND')
      const isAdminDemotion = target[0].role === 'admin' && role !== 'admin'
      if (isAdminDemotion && adminCount <= 1) throw new Error('LAST_ADMIN')
    })

    const rows = await db.update(user).set({ role, updatedAt: new Date() }).where(eq(user.id, id)).returning({ id: user.id, email: user.email, name: user.name, role: user.role })
    if (!rows.length) return NextResponse.json({ error: 'User not found.' }, { status: 404 })
    return NextResponse.json(rows[0], { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'LAST_ADMIN') {
      return NextResponse.json({ error: 'At least one admin account must remain.' }, { status: 409 })
    }
    return handleApiError(error)
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const current = await requireApiRole(['admin'])
    if (!(await consumeRateLimit(`user-manage:${current.user.id}`, 30, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many account changes. Try again later.' }, { status: 429 })
    }
    const { id } = await params
    if (id === current.user.id) return NextResponse.json({ error: 'You cannot delete your own account.' }, { status: 409 })

    await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(723018)`)
      const adminCount = await countAdmins()
      const target = await tx.select({ id: user.id, role: user.role }).from(user).where(eq(user.id, id)).limit(1)
      if (!target.length) throw new Error('USER_NOT_FOUND')
      if (target[0].role === 'admin' && adminCount <= 1) throw new Error('LAST_ADMIN')
    })

    const rows = await db.delete(user).where(eq(user.id, id)).returning({ id: user.id })
    if (!rows.length) return NextResponse.json({ error: 'User not found.' }, { status: 404 })
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'LAST_ADMIN') {
      return NextResponse.json({ error: 'At least one admin account must remain.' }, { status: 409 })
    }
    return handleApiError(error)
  }
}
