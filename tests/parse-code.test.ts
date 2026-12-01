import { describe, expect, it } from 'vitest'
import { parseScannedCode } from '../lib/scan/parse-code'
import type { ParsedCode } from '../lib/scan/parse-code'

const ORIGIN = 'https://meditrace-kappa.vercel.app'

describe('parseScannedCode', () => {
  it('accepts a patient URL on the app origin', () => {
    const result = parseScannedCode(`${ORIGIN}/patients/PT-000123`, ORIGIN)
    expect(result.kind).toBe('patient')
    expect(result.id).toBe('PT-000123')
  })

  it('accepts a bare PT- ID', () => {
    const result = parseScannedCode('PT-000123', ORIGIN)
    expect(result.kind).toBe('patient')
    expect(result.id).toBe('PT-000123')
  })

  it('accepts a wristband ID', () => {
    const result = parseScannedCode('WB-0025', ORIGIN)
    expect(result.kind).toBe('wristband')
    expect(result.id).toBe('WB-0025')
  })

  it('accepts legacy numeric wristband', () => {
    const result = parseScannedCode('14315', ORIGIN)
    expect(result.kind).toBe('wristband')
    expect(result.id).toBe('14315')
  })

  it('rejects a foreign origin URL', () => {
    const result = parseScannedCode('https://evil.com/patients/PT-000123', ORIGIN)
    expect(result.kind).toBe('invalid')
    expect(result.reason).toBe('origin')
  })

  it('rejects garbage', () => {
    const result = parseScannedCode('not-a-patient-id', ORIGIN)
    expect(result.kind).toBe('invalid')
    expect(result.reason).toBe('format')
  })

  it('rejects empty input', () => {
    const result = parseScannedCode('', ORIGIN)
    expect(result.kind).toBe('invalid')
    expect(result.reason).toBe('empty')
  })

  it('accepts PT- ID from a query param on app origin', () => {
    const result = parseScannedCode(`${ORIGIN}/verify?patient=PT-000999`, ORIGIN)
    expect(result.kind).toBe('patient')
    expect(result.id).toBe('PT-000999')
  })
})
