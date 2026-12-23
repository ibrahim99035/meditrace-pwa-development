import { describe, expect, it } from 'vitest'
import {
  INVALID_DEMO_PHONE_PATTERN,
  invalidDemoPhone,
  isValidScanPassword,
  scanPasswordForNumber,
} from '../lib/scan-password'
import { patientQrUrl } from '../lib/scan/qr-url'

describe('scan passwords', () => {
  it('creates unique 6-digit numeric PINs for the full demo range', () => {
    const passwords = Array.from({ length: 500 }, (_, index) => scanPasswordForNumber(index + 1))
    expect(passwords.every((password) => /^\d{6}$/.test(password))).toBe(true)
    expect(passwords.every((password) => isValidScanPassword(password))).toBe(true)
    expect(new Set(passwords).size).toBe(passwords.length)
  })

  it('rejects malformed PINs', () => {
    expect(isValidScanPassword('12345')).toBe(false)
    expect(isValidScanPassword('1234567')).toBe(false)
    expect(isValidScanPassword('12345a')).toBe(false)
    expect(isValidScanPassword(' 123456 ')).toBe(true)
    expect(isValidScanPassword(undefined)).toBe(false)
  })

  it('generates invalid-looking numeric demo phone numbers', () => {
    for (let number = 1; number <= 500; number += 1) {
      expect(invalidDemoPhone(number)).toMatch(INVALID_DEMO_PHONE_PATTERN)
      expect(invalidDemoPhone(number, true)).toMatch(INVALID_DEMO_PHONE_PATTERN)
    }
  })

  it('routes QR links through the scan password gate', () => {
    expect(patientQrUrl('https://example.test/', 'PT-000005')).toBe('https://example.test/scan?code=PT-000005')
  })
})
