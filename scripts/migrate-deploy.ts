import { loadEnvConfig } from '@next/env'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'
import { backfillPatientPayloads } from '../lib/db/backfill-patients'

async function main() {
  loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production')

  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  const enabled = process.env.VERCEL === '1' || process.env.MEDITRACE_RUN_MIGRATIONS === '1'

  if (!enabled) {
    process.stdout.write('[migrate] skipped (not a Vercel deploy; set MEDITRACE_RUN_MIGRATIONS=1 to force).\n')
    return
  }

  if (!url) {
    process.stderr.write('[migrate] no DATABASE_URL/DATABASE_URL_UNPOOLED configured; skipping.\n')
    return
  }

  const pool = new Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 20_000 })

  try {
    const db = drizzle(pool)
    await migrate(db, { migrationsFolder: 'drizzle' })
    process.stdout.write('[migrate] database migrations applied.\n')
    try {
      const updated = await backfillPatientPayloads(pool)
      process.stdout.write(`[migrate] backfilled ${updated} patient payload(s).\n`)
    } catch (backfillError) {
      process.stderr.write(`[migrate] patient backfill FAILED: ${backfillError instanceof Error ? backfillError.message : String(backfillError)}\n`)
    }
  } catch (error) {
    // Do not fail the deployment: report loudly, but let the app boot with its
    // seeded fallback data so the site stays up while the database is fixed.
    process.stderr.write(`[migrate] FAILED: ${error instanceof Error ? error.message : String(error)}\n`)
  } finally {
    await pool.end()
  }
}

void main().catch((error) => {
  process.stderr.write(`[migrate] FAILED: ${error instanceof Error ? error.message : String(error)}\n`)
})
