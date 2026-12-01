import { count, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import type { Tx } from '@/lib/db'

export async function countAdmins(tx?: Tx): Promise<number> {
  const client = tx ?? db
  const [row] = await client.select({ value: count() }).from(user).where(eq(user.role, 'admin'))
  return Number(row?.value ?? 0)
}
