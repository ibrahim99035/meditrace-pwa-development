import { loadEnvConfig } from '@next/env'
import { eq } from 'drizzle-orm'

loadEnvConfig(process.cwd(), true)
if (process.env.NODE_ENV === 'production') throw new Error('Demo user seeding is disabled in production.')
process.env.MEDITRACE_ALLOW_SEED_SIGNUP = 'true'

async function main() {
  const { auth } = await import('../lib/auth')
  const { db } = await import('../lib/db')
  const { user } = await import('../lib/db/schema')
  const users = [
    { name: 'MediTrace Demo Admin', email: 'admin@meditrace.test', password: 'MediTraceDemo2026!', role: 'admin' },
    { name: 'MediTrace Demo Nurse', email: 'nurse@meditrace.test', password: 'MediTraceDemo2026!', role: 'nurse' },
  ] as const

  try {
    for (const demoUser of users) {
      const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, demoUser.email)).limit(1)
      if (!existing) {
        const created = await auth.api.signUpEmail({
          body: { email: demoUser.email, password: demoUser.password, name: demoUser.name },
          headers: new Headers({ origin: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000' }),
        })
        await db.update(user).set({ role: demoUser.role, updatedAt: new Date() }).where(eq(user.id, created.user.id))
        process.stdout.write(`Created ${demoUser.role} demo user: ${demoUser.email}\n`)
      } else {
        await db.update(user).set({ role: demoUser.role, updatedAt: new Date() }).where(eq(user.id, existing.id))
        process.stdout.write(`Updated role for ${demoUser.email}; existing password was not changed.\n`)
      }
    }
  } finally {
    await db.$client.end()
  }
}

void main().catch(() => {
  process.stderr.write('Demo users could not be seeded. Verify the database connection and migration, then retry.\n')
  process.exitCode = 1
})
