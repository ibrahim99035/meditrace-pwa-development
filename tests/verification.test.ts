import { describe, expect, it } from 'vitest'
import { verifyAdministration, checkPatientMatch, checkAllergies, allRightsConfirmed } from '../lib/verification'
import { DRUG_CLASS_MAP, resolveDrug, normalizeDrugName } from '../lib/drug-classes'
import type { Patient, MedicationOrder } from '../lib/data/types'

function patient(overrides: Partial<Patient> = {}): Patient {
  return {
    id: 'PT-000001',
    fullName: 'Demo Patient',
    age: 40,
    dob: '1986-01-01',
    sex: 'Female',
    bloodType: 'O+',
    phone: '+201000000000',
    email: 'demo@example.com',
    address: { street: '1 Demo St', city: 'Cairo', country: 'EG' },
    allergies: [],
    chronicConditions: [],
    wristbandId: 'WB-0001',
    medications: [],
    vitalsHistory: [],
    recentVisits: [],
    labResults: [],
    insurance: { provider: 'Demo', policyNumber: '0', coverage: 'Basic', validUntil: '2099-01-01' },
    emergencyContact: { name: 'Demo Contact', relation: 'Partner', phone: '+201000000000' },
    status: 'Active',
    registeredOn: '2025-01-01',
    updatedAt: '2026-12-01',
    ...overrides,
  }
}

function order(overrides: Partial<MedicationOrder> = {}): MedicationOrder {
  return {
    id: 'ORD-000001',
    patientId: 'PT-000001',
    drugName: 'Amlodipine',
    genericName: 'amlodipine',
    drugClass: 'Calcium channel blockers',
    dose: '5 mg',
    route: 'PO',
    frequency: 'Once daily',
    scheduledTime: new Date().toISOString(),
    prescriber: 'Dr. Demo',
    status: 'pending',
    createdBy: 'seed',
    createdAt: new Date().toISOString(),
    ...overrides,
  }
}

describe('verifyAdministration', () => {
  it('clean match returns ok', () => {
    const result = verifyAdministration({ scannedPatient: patient(), order: order() })
    expect(result.status).toBe('ok')
    expect(result.alerts).toEqual([])
    expect(result.canOverride).toBe(true)
  })

  it('wrong patient is blocked and not overridable', () => {
    const result = verifyAdministration({
      scannedPatient: patient({ id: 'PT-000002' }),
      order: order(),
    })
    expect(result.status).toBe('blocked')
    expect(result.alerts).toContain('WRONG_PATIENT')
    expect(result.canOverride).toBe(false)
  })

  it('direct allergy is blocked', () => {
    const result = verifyAdministration({
      scannedPatient: patient({
        allergies: [{ substance: 'Amlodipine', drugClass: 'Calcium channel blockers', reaction: 'Rash', severity: 'moderate' }],
      }),
      order: order(),
    })
    expect(result.status).toBe('blocked')
    expect(result.alerts).toContain('ALLERGY_DIRECT')
  })

  it('same class allergy is blocked', () => {
    const result = verifyAdministration({
      scannedPatient: patient({
        allergies: [{ substance: 'Penicillin', drugClass: 'Penicillins', reaction: 'Rash', severity: 'moderate' }],
      }),
      order: order({ drugName: 'Amoxicillin', genericName: 'amoxicillin', drugClass: 'Penicillins' }),
    })
    expect(result.status).toBe('blocked')
    expect(result.alerts).toContain('ALLERGY_CLASS')
  })

  it('cross-reactivity is blocked', () => {
    const result = verifyAdministration({
      scannedPatient: patient({
        allergies: [{ substance: 'Penicillin', drugClass: 'Penicillins', reaction: 'Rash', severity: 'moderate' }],
      }),
      order: order({ drugName: 'Cephalexin', genericName: 'cephalexin', drugClass: 'Cephalosporins' }),
    })
    expect(result.status).toBe('blocked')
    expect(result.alerts).toContain('ALLERGY_CROSS')
  })

  it('unknown drug is a warning, never ok', () => {
    const result = verifyAdministration({
      scannedPatient: patient(),
      order: order({ drugName: 'Zorbamycin', genericName: 'zorbamycin', drugClass: 'Unknown' }),
    })
    expect(result.status).toBe('warning')
    expect(result.alerts).toContain('UNKNOWN_DRUG')
  })

  it('no allergy data is a warning', () => {
    const result = verifyAdministration({
      scannedPatient: { ...patient(), allergies: undefined },
      order: order(),
    })
    expect(result.status).toBe('warning')
    expect(result.alerts).toContain('NO_ALLERGY_DATA')
  })

  it('non-pending order is blocked', () => {
    const result = verifyAdministration({
      scannedPatient: patient(),
      order: order({ status: 'administered' }),
    })
    expect(result.status).toBe('blocked')
    expect(result.alerts).toContain('ORDER_NOT_PENDING')
  })
})

describe('checkPatientMatch', () => {
  it('returns WRONG_PATIENT on mismatch', () => {
    expect(checkPatientMatch({ id: 'PT-000001' }, { patientId: 'PT-000002' })).toEqual(['WRONG_PATIENT'])
    expect(checkPatientMatch({ id: 'PT-000001' }, { patientId: 'PT-000001' })).toEqual([])
  })
})

describe('checkAllergies', () => {
  it('returns UNKNOWN_DRUG for unmapped drugs', () => {
    const { alerts, drugClass } = checkAllergies({ allergies: [] }, 'Zorbamycin')
    expect(alerts).toContain('UNKNOWN_DRUG')
    expect(drugClass).toBeNull()
  })

  it('returns NO_ALLERGY_DATA when allergy data is missing', () => {
    const { alerts, drugClass } = checkAllergies({ allergies: undefined }, 'Amlodipine')
    expect(alerts).toContain('NO_ALLERGY_DATA')
    expect(drugClass).toBe('Calcium channel blockers')
  })
})

describe('allRightsConfirmed', () => {
  it('requires all six', () => {
    expect(allRightsConfirmed({ rightPatient: true })).toBe(false)
    expect(allRightsConfirmed({ rightPatient: true, rightDrug: true, rightDose: true, rightRoute: true, rightTime: true, rightDocumentation: true })).toBe(true)
    expect(allRightsConfirmed(null)).toBe(false)
  })
})

describe('drug classes', () => {
  it('resolves amoxicillin to Penicillins', () => {
    const drug = resolveDrug('Amoxicillin')
    expect(drug?.drugClass).toBe('Penicillins')
    expect(DRUG_CLASS_MAP['amoxicillin']).toBe('Penicillins')
  })

  it('maps local brand names to the generic class', () => {
    expect(resolveDrug('Clexane')?.normalized).toBe('enoxaparin')
    expect(resolveDrug('Unictam')?.drugClass).toBe('Penicillins')
    expect(resolveDrug('Plavix')?.drugClass).toBe('Antiplatelet agents')
    expect(resolveDrug('Controloc')?.drugClass).toBe('Proton pump inhibitors')
  })

  it('normalizes names', () => {
    expect(normalizeDrugName('Amoxicillin 500 mg')).toBe('amoxicillin')
  })
})
