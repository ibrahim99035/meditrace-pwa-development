import { NextResponse } from 'next/server'
import { z } from 'zod'

export class AuthError extends Error {
  status: 401 | 403

  constructor(message: 'UNAUTHORIZED' | 'FORBIDDEN') {
    super(message)
    this.name = 'AuthError'
    this.status = message === 'FORBIDDEN' ? 403 : 401
  }
}

const MESSAGES: Record<string, { status: number; error: string }> = {
  UNAUTHORIZED: { status: 401, error: 'Unauthorized' },
  FORBIDDEN: { status: 403, error: 'Forbidden' },
  WRISTBAND_TAKEN: { status: 409, error: 'That wristband ID is already assigned to another patient.' },
  PATIENT_LIMIT: { status: 409, error: 'The database patient limit of 500 has been reached.' },
  PATIENT_SEQUENCE_INVALID: { status: 500, error: 'The patient number sequence is not configured correctly.' },
  SEED_PATIENT_READ_ONLY: { status: 409, error: 'Bundled demo records are read-only. Create a database patient first.' },
  AMBIGUOUS_WRISTBAND: { status: 409, error: 'More than one patient has that wristband. Resolve the duplicate before continuing.' },
  LAST_ADMIN: { status: 409, error: 'At least one admin account must remain.' },
  ORDER_NOT_FOUND: { status: 404, error: 'Medication order not found.' },
  PATIENT_NOT_FOUND: { status: 404, error: 'Patient not found.' },
  RIGHTS_INCOMPLETE: { status: 400, error: 'All six rights must be confirmed before administration.' },
  OVERRIDE_REASON_REQUIRED: { status: 400, error: 'An override reason is required for this alert.' },
  OVERRIDE_NOT_ALLOWED: { status: 409, error: 'This alert cannot be overridden in the app.' },
  RESULT_BLOCKED: { status: 409, error: 'The verification is blocked. Do not administer.' },
}

export function handleApiError(error: unknown) {
  const headers = { 'Cache-Control': 'no-store' }

  if (error instanceof AuthError) return NextResponse.json({ error: MESSAGES[error.message].error }, { status: error.status, headers })
  if (error instanceof z.ZodError) return NextResponse.json({ error: 'Check the submitted details and try again.', issues: error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400, headers })

  const message = error instanceof Error ? error.message : ''
  const mapped = MESSAGES[message]
  if (mapped) return NextResponse.json({ error: mapped.error }, { status: mapped.status, headers })

  return NextResponse.json({ error: 'The request could not be completed.' }, { status: 500, headers })
}
