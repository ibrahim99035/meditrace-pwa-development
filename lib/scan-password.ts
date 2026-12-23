export const SCAN_PASSWORD_PATTERN = /^\d{6}$/

/** Deterministic, unique 6-digit PIN for a patient sequence number. */
export function scanPasswordForNumber(patientNumber: number): string {
  const safeNumber = Number.isFinite(patientNumber) && patientNumber > 0 ? Math.floor(patientNumber) : 1
  return String(100000 + ((safeNumber * 61517 + 23011) % 900000)).padStart(6, '0')
}

/** Recovers the same seed PIN for a PT- patient ID, used as a fallback/backfill. */
export function scanPasswordFromPatientId(patientId: string): string {
  const match = patientId.match(/^PT-(\d{6})$/)
  return scanPasswordForNumber(match ? Number(match[1]) : 1)
}

export function isValidScanPassword(value: string | undefined | null): boolean {
  return SCAN_PASSWORD_PATTERN.test(value?.trim() ?? '')
}

/** Invalid-looking but number-shaped demo phone, e.g. 000-000-0001. */
export function invalidDemoPhone(patientNumber: number, contact = false): string {
  const safeNumber = Number.isFinite(patientNumber) && patientNumber > 0 ? Math.floor(patientNumber) : 1
  const digits = contact ? 5000 + (safeNumber % 5000) : safeNumber % 5000
  return `000-000-${String(digits).padStart(4, '0')}`
}

export const INVALID_DEMO_PHONE_PATTERN = /^000-000-\d{4}$/
