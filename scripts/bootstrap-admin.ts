import { loadEnvConfig } from '@next/env'
import { eq } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { assertSafeTarget } from '@/scripts/assert-safe-target'

loadEnvConfig(process.cwd(), true)
assertSafeTarget({ script: 'bootstrap-admin', target: 'production' })

async function main() {
  const adminEmail = process.env.MEDITRACE_ADMIN_EMAIL?.trim().toLowerCase()
  if (!adminEmail) {
    process.stderr.write('MEDITRACE_ADMIN_EMAIL is not set. Aborting bootstrap.\n')
    process.exitCode = 1
    return
  }

  const adminPassword = process.env.MEDITRACE_ADMIN_PASSWORD ?? crypto.randomUUID() + crypto.randomUUID()
  const [existing] = await db.select({ id: user.id, email: user.email, role: user.role }).from(user).where(eq(user.email, adminEmail)).limit(1)

  if (existing) {
    await db.update(user).set({ role: 'admin', updatedAt: new Date() }).where(eq(user.id, existing.id))
    process.stdout.write(`Existing account ${adminEmail} promoted to admin.\n`)
    return
  }

  const created = await auth.api.signUpEmail({
    body: { email: adminEmail, password: adminPassword, name: 'MediTrace Admin' },
    headers: new Headers({ origin: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000' }),
  })
  await db.update(user).set({ role: 'admin', updatedAt: new Date() }).where(eq(user.id, created.user.id))
  process.stdout.write(`Created admin account: ${adminEmail}\n`)
  process.stdout.write(`Generated password (save it now, it will not be printed again): ${adminPassword}\n`)
}

void main().catch((error) => {
  process.stderr.write(`Bootstrap failed: ${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
