export type ParsedCode =
  | { kind: 'patient'; id: string }
  | { kind: 'wristband'; id: string }
  | { kind: 'invalid'; reason: 'empty' | 'origin' | 'format' }

const PATIENT_PATTERN = /^PT-\d{6}$/
const WRISTBAND_PATTERN = /^(WB-\d{4,6}|\d{3,12})$/

function normalizeOrigin(origin: string) {
  try {
    return new URL(origin).origin
  } catch {
    return origin
  }
}

/**
 * Accepts a patient/wristband ID or a URL produced by this app. URLs from any
 * other origin are rejected so a QR code cannot redirect the scanner elsewhere.
 */
export function parseScannedCode(raw: string, appOrigin: string): ParsedCode {
  const value = raw.trim()
  if (!value) return { kind: 'invalid', reason: 'empty' }

  if (/^https?:\/\//i.test(value)) {
    let url: URL
    try {
      url = new URL(value)
    } catch {
      return { kind: 'invalid', reason: 'format' }
    }
    if (url.origin !== normalizeOrigin(appOrigin)) return { kind: 'invalid', reason: 'origin' }

    const patientMatch = url.pathname.match(/^\/patients\/([^/]+)\/?$/)
    const candidate = patientMatch?.[1]
      ? decodeURIComponent(patientMatch[1])
      : url.searchParams.get('wb') ?? url.searchParams.get('wristband') ?? url.searchParams.get('id') ?? url.searchParams.get('patient') ?? url.searchParams.get('code')
    return classify(candidate ?? '')
  }

  return classify(value)
}

function classify(value: string): ParsedCode {
  const normalized = value.trim().toUpperCase()
  if (PATIENT_PATTERN.test(normalized)) return { kind: 'patient', id: normalized }
  if (WRISTBAND_PATTERN.test(normalized)) return { kind: 'wristband', id: normalized }
  return { kind: 'invalid', reason: 'format' }
}
