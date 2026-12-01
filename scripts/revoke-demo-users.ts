import { loadEnvConfig } from '@next/env'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { countAdmins } from '@/lib/users'
import { assertSafeTarget } from '@/scripts/assert-safe-target'

loadEnvConfig(process.cwd(), true)
assertSafeTarget({ script: 'revoke-demo-users', target: 'production' })

const confirm = process.argv.includes('--confirm')

async function main() {
  const demoUsers = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role })
    .from(user)
    .where(eq(user.email, 'admin@meditrace.test'))
  // The plan says "users whose email ends in @meditrace.test". Drizzle's eq
  // does exact match; use a raw SQL ILIKE for the suffix match.
  const allDemoUsers = await db.execute<{ id: string; name: string; email: string; role: string }>(
    `SELECT id, name, email, role FROM "user" WHERE email ILIKE '%@meditrace.test' ORDER BY email`,
  )

  if (allDemoUsers.rows.length === 0) {
    process.stdout.write('No @meditrace.test users found. Nothing to revoke.\n')
    return
  }

  process.stdout.write(`Found ${allDemoUsers.rows.length} @meditrace.test account(s):\n`)
  for (const account of allDemoUsers.rows) {
    process.stdout.write(`  - ${account.email} (${account.name || 'no name'}, role: ${account.role})\n`)
  }

  const adminCount = await countAdmins()
  const remainingAdmins = adminCount - allDemoUsers.rows.filter((u) => u.role === 'admin').length
  process.stdout.write(`Admin accounts would remain: ${remainingAdmins}\n`)

  if (!confirm) {
    process.stdout.write('\nDry-run only. No accounts were deleted.\n')
    process.stdout.write('Re-run with --confirm to delete these accounts and cascade their sessions/accounts.\n')
    return
  }

  if (remainingAdmins <= 0) {
    process.stderr.write('Aborting: deleting these accounts would leave zero admin accounts. Bootstrap a real admin first.\n')
    process.exitCode = 1
    return
  }

  for (const account of allDemoUsers.rows) {
    await db.delete(user).where(eq(user.id, account.id))
    process.stdout.write(`Deleted ${account.email} and cascaded sessions/accounts.\n`)
  }

  const finalAdminCount = await countAdmins()
  process.stdout.write(`Revocation complete. Admin accounts remaining: ${finalAdminCount}\n`)
}

void main().catch((error) => {
  process.stderr.write(`Revoke failed: ${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
