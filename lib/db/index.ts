import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('DATABASE_URL is not configured.')

function warnIfNotPooledUrl(value: string) {
  try {
    const host = new URL(value).hostname
    if (process.env.NODE_ENV === 'production' && !host.includes('-pooler')) {
      console.warn('DATABASE_URL does not use the Neon pooler host. Serverless deployments should use the -pooler connection string.')
    }
  } catch {
    // Ignore malformed URLs here; the driver will report a useful error.
  }
}

warnIfNotPooledUrl(connectionString)

// Serverless functions should not hold more than one connection per instance.
export const pool = new Pool({ connectionString, max: 1, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 10_000 })
export const db = drizzle(pool, { schema })

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
