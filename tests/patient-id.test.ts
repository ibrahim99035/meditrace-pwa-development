import { describe, expect, it } from 'vitest'
import { extractPatientIdCandidates } from '../lib/ocr/patient-id'

describe('extractPatientIdCandidates', () => {
  it('extracts a printed patient ID', () => {
    expect(extractPatientIdCandidates('Patient ID: PT-000005')).toContainEqual({
      kind: 'patient',
      value: 'PT-000005',
    })
  })

  it('repairs common OCR digit confusions inside a patient ID', () => {
    expect(extractPatientIdCandidates('PTO0000S')).toContainEqual({
      kind: 'patient',
      value: 'PT-000005',
    })
  })

  it('pads a patient ID when OCR drops leading zeroes', () => {
    expect(extractPatientIdCandidates('PT-5')).toContainEqual({
      kind: 'patient',
      value: 'PT-000005',
    })
  })

  it('extracts a bare wristband number', () => {
    expect(extractPatientIdCandidates('Wristband 41276')).toContainEqual({
      kind: 'wristband',
      value: '41276',
    })
  })

  it('extracts both WB-prefixed and bare wristband forms', () => {
    expect(extractPatientIdCandidates('WB-41276')).toEqual([
      { kind: 'wristband', value: 'WB-41276' },
      { kind: 'wristband', value: '41276' },
    ])
  })

  it('does not repeat the digits of a patient ID as a bare wristband', () => {
    expect(extractPatientIdCandidates('PT-000005')).toEqual([
      { kind: 'patient', value: 'PT-000005' },
    ])
  })

  it('returns no candidates when the image has no ID-shaped text', () => {
    expect(extractPatientIdCandidates('MediTrace patient wristband')).toEqual([])
  })
})
