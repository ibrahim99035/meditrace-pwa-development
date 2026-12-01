/**
 * Safety guard for scripts that write or delete accounts/data.
 *
 * Default (safe) mode refuses when NODE_ENV or VERCEL_ENV is production,
 * requires MEDITRACE_ALLOW_SEED=1, and requires MEDITRACE_SEED_DB_HOST to
 * match the DATABASE_URL host exactly.
 *
 * Options:
 *   script - name printed in refusal messages
 *   target - 'development' (default) or 'production'. When 'production', the
 *            NODE_ENV/Vercel production check is skipped but
 *            MEDITRACE_CONFIRM_PRODUCTION=1 is additionally required. The
 *            host match and allow-seed checks still apply.
 */
export type AssertSafeTargetOptions = {
  script: string
  target?: 'development' | 'production'
}

export function assertSafeTarget(options: AssertSafeTargetOptions): void {
  const { script, target = 'development' } = options

  const nodeEnv = process.env.NODE_ENV
  const vercelEnv = process.env.VERCEL_ENV

  if (target === 'development' && (nodeEnv === 'production' || vercelEnv === 'production')) {
    process.stderr.write(`${script}: refusing to run in production environment (NODE_ENV=${nodeEnv}, VERCEL_ENV=${vercelEnv}).\n`)
    process.exitCode = 1
    throw new Error(`${script}: refused to run in production`)
  }

  if (process.env.MEDITRACE_ALLOW_SEED !== '1') {
    process.stderr.write(`${script}: refusing to run. Set MEDITRACE_ALLOW_SEED=1 to enable.\n`)
    process.exitCode = 1
    throw new Error(`${script}: MEDITRACE_ALLOW_SEED not set`)
  }

  if (target === 'production' && process.env.MEDITRACE_CONFIRM_PRODUCTION !== '1') {
    process.stderr.write(`${script}: refusing to run against production. Set MEDITRACE_CONFIRM_PRODUCTION=1 to confirm.\n`)
    process.exitCode = 1
    throw new Error(`${script}: production not confirmed`)
  }

  const allowedHost = process.env.MEDITRACE_SEED_DB_HOST?.trim()
  if (!allowedHost) {
    process.stderr.write(`${script}: refusing to run. Set MEDITRACE_SEED_DB_HOST to the exact database host you intend to target.\n`)
    process.exitCode = 1
    throw new Error(`${script}: MEDITRACE_SEED_DB_HOST not set`)
  }

  const databaseUrl = process.env.DATABASE_URL ?? process.env.DATABASE_URL_UNPOOLED
  if (!databaseUrl) {
    process.stderr.write(`${script}: refusing to run. DATABASE_URL is not configured.\n`)
    process.exitCode = 1
    throw new Error(`${script}: DATABASE_URL not configured`)
  }

  let targetHost: string
  try {
    targetHost = new URL(databaseUrl).hostname
  } catch {
    process.stderr.write(`${script}: refusing to run. DATABASE_URL is not a valid URL.\n`)
    process.exitCode = 1
    throw new Error(`${script}: DATABASE_URL is not a valid URL`)
  }

  if (targetHost !== allowedHost) {
    process.stderr.write(`${script}: refusing to run. DATABASE_URL host "${targetHost}" does not match MEDITRACE_SEED_DB_HOST "${allowedHost}".\n`)
    process.exitCode = 1
    throw new Error(`${script}: DATABASE_URL host mismatch`)
  }
}
