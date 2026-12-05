export type PatientIdCandidate = {
  kind: 'patient' | 'wristband'
  value: string
}

/**
 * Tesseract often confuses digits with visually similar letters. These are
 * only applied inside an ID-shaped token, never to the whole image text.
 */
const DIGIT_CONFUSIONS: Record<string, string> = {
  O: '0',
  Q: '0',
  D: '0',
  I: '1',
  L: '1',
  '|': '1',
  S: '5',
  B: '8',
  Z: '2',
  G: '6',
  T: '7',
  A: '4',
  E: '3',
}

const DIGIT_GROUP = '0-9OQDLISBZGTAE\\|'
const PATIENT_PATTERN = new RegExp(`\\bP\\s*T\\s*[-:.]?\\s*([${DIGIT_GROUP}]{1,6})\\b`, 'g')
const WRISTBAND_PATTERN = new RegExp(`\\bW\\s*B\\s*[-:.]?\\s*([${DIGIT_GROUP}]{4,12})\\b`, 'g')
const STANDALONE_PATTERN = new RegExp(`\\b[${DIGIT_GROUP}]{3,12}\\b`, 'g')

function normalizeText(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

function toDigits(value: string): string {
  return [...value].map((character) => DIGIT_CONFUSIONS[character] ?? character).join('')
}

function addCandidate(
  candidates: PatientIdCandidate[],
  seen: Set<string>,
  kind: PatientIdCandidate['kind'],
  value: string,
) {
  const key = `${kind}:${value}`
  if (seen.has(key)) return
  seen.add(key)
  candidates.push({ kind, value })
}

/**
 * Extracts likely patient identifiers from OCR text. It accepts a PT- patient
 * ID, a WB- wristband, or a bare wristband number. The result is only a list
 * of candidates: the caller must still confirm the patient before continuing.
 */
export function extractPatientIdCandidates(raw: string): PatientIdCandidate[] {
  const text = normalizeText(raw)
  if (!text) return []

  const candidates: PatientIdCandidate[] = []
  const seen = new Set<string>()

  for (const match of text.matchAll(PATIENT_PATTERN)) {
    const digits = toDigits(match[1] ?? '')
    if (!digits) continue
    addCandidate(candidates, seen, 'patient', `PT-${digits.padStart(6, '0')}`)
  }

  for (const match of text.matchAll(WRISTBAND_PATTERN)) {
    const digits = toDigits(match[1] ?? '')
    if (!digits) continue
    addCandidate(candidates, seen, 'wristband', `WB-${digits}`)
    // Seeded wristbands are stored without the WB- prefix.
    addCandidate(candidates, seen, 'wristband', digits)
  }

  // Remove prefixed IDs before looking for bare numbers so their digits do not
  // become duplicate candidates.
  const withoutPrefixed = text
    .replace(PATIENT_PATTERN, ' ')
    .replace(WRISTBAND_PATTERN, ' ')

  for (const match of withoutPrefixed.matchAll(STANDALONE_PATTERN)) {
    const digits = toDigits(match[0])
    if (digits.length < 3 || digits.length > 12) continue
    addCandidate(candidates, seen, 'wristband', digits)
  }

  return candidates
}
