import type { Pool } from 'pg'
import { invalidDemoPhone, isValidScanPassword, scanPasswordForNumber } from '../scan-password'

type PatientRow = {
  id: string
  patient_number: number
  payload: Record<string, unknown> | null
}

/**
 * Backfills database-created patient payloads so they match the current demo
 * shape: clinical history fields, a 6-digit scan password, and obviously
 * fictional phone numbers (000-000-####).
 */
export async function backfillPatientPayloads(pool: Pool): Promise<number> {
  const result = await pool.query<PatientRow>(
    'SELECT id, patient_number, payload FROM meditrace_patients',
  )
  const usedPasswords = new Set<string>()
  const updates: Array<{ id: string; payload: Record<string, unknown> }> = []

  for (const row of result.rows) {
    const current = row.payload ?? {}
    const number = Number.isFinite(Number(row.patient_number))
      ? Number(row.patient_number)
      : Number(row.id.match(/\d+/)?.[0] ?? 1)
    const existingPassword = typeof current.scanPassword === 'string' && isValidScanPassword(current.scanPassword)
      ? current.scanPassword.trim()
      : ''
    let password = existingPassword
    if (!password || usedPasswords.has(password)) {
      let offset = 0
      do {
        password = scanPasswordForNumber(((number - 1 + offset) % 900000) + 1)
        offset += 1
      } while (usedPasswords.has(password))
    }
    usedPasswords.add(password)

    const currentContact = current.emergencyContact && typeof current.emergencyContact === 'object'
      ? (current.emergencyContact as Record<string, unknown>)
      : {}
    const next: Record<string, unknown> = {
      ...current,
      diagnosis: current.diagnosis ?? '',
      chiefComplaint: current.chiefComplaint ?? '',
      presentHealthHistory: current.presentHealthHistory ?? '',
      medicalHistory: current.medicalHistory ?? '',
      surgicalHistory: current.surgicalHistory ?? '',
      familyHistory: current.familyHistory ?? '',
      scanPassword: password,
      phone: invalidDemoPhone(number),
      emergencyContact: {
        name: currentContact.name ?? 'Not provided',
        relation: currentContact.relation ?? 'Not provided',
        phone: invalidDemoPhone(number, true),
      },
    }

    if (JSON.stringify(next) !== JSON.stringify(current)) {
      updates.push({ id: row.id, payload: next })
    }
  }

  for (const update of updates) {
    await pool.query('UPDATE meditrace_patients SET payload = $1::jsonb WHERE id = $2', [
      JSON.stringify(update.payload),
      update.id,
    ])
  }
  return updates.length
}
