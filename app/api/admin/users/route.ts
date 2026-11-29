import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'
import { z } from 'zod'
import { db } from '@/lib/db'
import { account, user } from '@/lib/db/schema'
import { requireApiRole } from '@/lib/server-auth'
import { consumeRateLimit } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await requireApiRole(['admin'])
    const users = await db.select({ id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt }).from(user).orderBy(user.createdAt)
    return NextResponse.json(users, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    const status = error instanceof Error && error.message === 'FORBIDDEN' ? 403 : 401
    return NextResponse.json({ error: status === 403 ? 'Forbidden' : 'Unauthorized' }, { status, headers: { 'Cache-Control': 'no-store' } })
  }
}

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  password: z.string().min(12).max(128),
  role: z.enum(['admin', 'nurse']),
})

export async function POST(request: Request) {
  try {
    const current = await requireApiRole(['admin'])
    if (!(await consumeRateLimit(`user-manage:${current.user.id}`, 30, 60 * 60 * 1000))) return NextResponse.json({ error: 'Too many account changes. Try again later.' }, { status: 429 })
    const input = createUserSchema.parse(await request.json())
    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, input.email)).limit(1)
    if (existing) return NextResponse.json({ error: 'A user with that email already exists.' }, { status: 409 })
    const id = crypto.randomUUID()
    const password = await hashPassword(input.password)
    await db.transaction(async (tx) => {
      await tx.insert(user).values({ id, name: input.name, email: input.email, emailVerified: false, role: input.role })
      await tx.insert(account).values({ id: crypto.randomUUID(), accountId: id, providerId: 'credential', userId: id, password })
    })
    return NextResponse.json({ id, name: input.name, email: input.email, role: input.role }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: 'Check the user details. Passwords must be at least 12 characters.' }, { status: 400 })
    if (error instanceof Error && error.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (error instanceof Error && error.message === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    const status = typeof error === 'object' && error !== null && 'code' in error && error.code === '23505' ? 409 : 500
    return NextResponse.json({ error: status === 409 ? 'A user with that email already exists.' : 'The user could not be created.' }, { status })
  }
}
