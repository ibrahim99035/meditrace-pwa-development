import { loadEnvConfig } from '@next/env'
import { Pool } from 'pg'
import { backfillPatientPayloads } from '../lib/db/backfill-patients'

async function main() {
  loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production')
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  if (!url) {
    process.stderr.write('[backfill] no DATABASE_URL/DATABASE_URL_UNPOOLED configured; skipping.\n')
    return
  }
  const pool = new Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 20_000 })
  try {
    const updated = await backfillPatientPayloads(pool)
    process.stdout.write(`[backfill] updated ${updated} patient payload(s).\n`)
  } finally {
    await pool.end()
  }
}

void main().catch((error) => {
  process.stderr.write(`[backfill] FAILED: ${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
