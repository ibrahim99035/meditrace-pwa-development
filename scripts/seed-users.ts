import { loadEnvConfig } from '@next/env'
import { eq } from 'drizzle-orm'
import { randomBytes } from 'node:crypto'
import { assertSafeTarget } from '@/scripts/assert-safe-target'

loadEnvConfig(process.cwd(), true)
assertSafeTarget({ script: 'seed-users' })

const ALLOW_SEED_SIGNUP = process.env.MEDITRACE_ALLOW_SEED_SIGNUP === 'true'
process.env.MEDITRACE_ALLOW_SEED_SIGNUP = 'true'

async function main() {
  const { auth } = await import('../lib/auth')
  const { db } = await import('../lib/db')
  const { user } = await import('../lib/db/schema')

  const users = [
    { name: 'MediTrace Demo Admin', email: 'admin@meditrace.test', role: 'admin' },
    { name: 'MediTrace Demo Nurse', email: 'nurse@meditrace.test', role: 'nurse' },
  ] as const

  try {
    for (const demoUser of users) {
      const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, demoUser.email)).limit(1)
      const generatedPassword = randomBytes(18).toString('base64url')

      if (!existing) {
        if (!ALLOW_SEED_SIGNUP) {
          process.stdout.write(`Skipping ${demoUser.email}: sign-up is disabled (MEDITRACE_ALLOW_SEED_SIGNUP !== 'true').\n`)
          continue
        }
        const created = await auth.api.signUpEmail({
          body: { email: demoUser.email, password: generatedPassword, name: demoUser.name },
          headers: new Headers({ origin: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000' }),
        })
        await db.update(user).set({ role: demoUser.role, updatedAt: new Date() }).where(eq(user.id, created.user.id))
        process.stdout.write(`Created ${demoUser.role} demo user: ${demoUser.email}\n`)
        process.stdout.write(`  Generated password (print once): ${generatedPassword}\n`)
      } else {
        await db.update(user).set({ role: demoUser.role, updatedAt: new Date() }).where(eq(user.id, existing.id))
        process.stdout.write(`Updated role for ${demoUser.email}; existing password was not changed.\n`)
      }
    }
  } finally {
    await db.$client.end()
  }
}

void main().catch((error) => {
  process.stderr.write(`Demo users could not be seeded. ${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
