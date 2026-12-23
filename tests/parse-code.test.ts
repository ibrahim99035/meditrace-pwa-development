import { describe, expect, it } from 'vitest'
import { parseScannedCode, type ParsedCode } from '../lib/scan/parse-code'

const ORIGIN = 'https://meditrace-kappa.vercel.app'

function patientId(result: ParsedCode): string {
  if (result.kind !== 'patient') throw new Error(`Expected a patient code, received "${result.kind}".`)
  return result.id
}

function wristbandId(result: ParsedCode): string {
  if (result.kind !== 'wristband') throw new Error(`Expected a wristband code, received "${result.kind}".`)
  return result.id
}

function invalidReason(result: ParsedCode): string {
  if (result.kind !== 'invalid') throw new Error(`Expected an invalid code, received "${result.kind}".`)
  return result.reason
}

describe('parseScannedCode', () => {
  it('accepts a patient URL on the app origin', () => {
    const result = parseScannedCode(`${ORIGIN}/patients/PT-000123`, ORIGIN)
    expect(result.kind).toBe('patient')
    expect(patientId(result)).toBe('PT-000123')
  })

  it('accepts a bare PT- ID', () => {
    const result = parseScannedCode('PT-000123', ORIGIN)
    expect(result.kind).toBe('patient')
    expect(patientId(result)).toBe('PT-000123')
  })

  it('accepts a wristband ID', () => {
    const result = parseScannedCode('WB-0025', ORIGIN)
    expect(result.kind).toBe('wristband')
    expect(wristbandId(result)).toBe('WB-0025')
  })

  it('accepts legacy numeric wristband', () => {
    const result = parseScannedCode('14315', ORIGIN)
    expect(result.kind).toBe('wristband')
    expect(wristbandId(result)).toBe('14315')
  })

  it('rejects a foreign origin URL', () => {
    const result = parseScannedCode('https://evil.com/patients/PT-000123', ORIGIN)
    expect(result.kind).toBe('invalid')
    expect(invalidReason(result)).toBe('origin')
  })

  it('rejects garbage', () => {
    const result = parseScannedCode('not-a-patient-id', ORIGIN)
    expect(result.kind).toBe('invalid')
    expect(invalidReason(result)).toBe('format')
  })

  it('rejects empty input', () => {
    const result = parseScannedCode('', ORIGIN)
    expect(result.kind).toBe('invalid')
    expect(invalidReason(result)).toBe('empty')
  })

  it('accepts PT- ID from a query param on app origin', () => {
    const result = parseScannedCode(`${ORIGIN}/verify?patient=PT-000999`, ORIGIN)
    expect(result.kind).toBe('patient')
    expect(patientId(result)).toBe('PT-000999')
  })

  it('accepts the scan QR code query URL', () => {
    const result = parseScannedCode(`${ORIGIN}/scan?code=PT-000005`, ORIGIN)
    expect(result.kind).toBe('patient')
    expect(patientId(result)).toBe('PT-000005')
  })

  it('rejects a scan code URL on a foreign origin', () => {
    const result = parseScannedCode('https://evil.com/scan?code=PT-000005', ORIGIN)
    expect(result.kind).toBe('invalid')
    expect(invalidReason(result)).toBe('origin')
  })
})
