import { describe, expect, it } from 'vitest'
import { buildCaseOrders, buildCasePatients } from '../lib/data/cases'
import { toPatientSummary } from '../lib/data/types'
import { verifyAdministration } from '../lib/verification'
import { INVALID_DEMO_PHONE_PATTERN, isValidScanPassword } from '../lib/scan-password'

const patients = buildCasePatients()
const orders = buildCaseOrders(patients)

function byWristband(wristband: string) {
  const patient = patients.find((candidate) => candidate.wristbandId === wristband)
  if (!patient) throw new Error(`No case patient for wristband ${wristband}`)
  return patient
}

function orderFor(wristband: string, drugName: string) {
  const patient = byWristband(wristband)
  const order = orders.find((candidate) => candidate.patientId === patient.id && candidate.drugName === drugName)
  if (!order) throw new Error(`No ${drugName} order for wristband ${wristband}`)
  return order
}

describe('graduation case data', () => {
  it('builds the 14-case demo roster with unique wristbands', () => {
    expect(patients).toHaveLength(14)
    expect(new Set(patients.map((patient) => patient.wristbandId)).size).toBe(14)
  })

  it('includes the two fictional demo cases', () => {
    expect(byWristband('84512').fullName).toBe('Nadia Mostafa El-Sayed')
    expect(byWristband('61047').fullName).toBe('Karim Adel Fahmy')
  })

  it('documents a severe Penicillin allergy on all 14 patients', () => {
    for (const patient of patients) {
      expect(patient.allergiesDocumented).toBe(true)
      expect(patient.allergies).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ substance: 'Penicillin', drugClass: 'Penicillins', severity: 'severe' }),
        ]),
      )
    }
    expect(byWristband('62591').allergies[0]).toEqual(
      expect.objectContaining({ substance: 'Penicillin', drugClass: 'Penicillins', reaction: 'Anaphylaxis' }),
    )
    expect(orderFor('62591', 'Cefazolin').drugClass).toBe('Cephalosporins')
  })

  it('blocks Omar + Cefazolin with a cross-reactivity alert', () => {
    const result = verifyAdministration({ scannedPatient: byWristband('62591'), order: orderFor('62591', 'Cefazolin') })
    expect(result.status).toBe('blocked')
    expect(result.alerts).toContain('ALLERGY_CROSS')
  })

  it('keeps the correct match safe and the wrong patient blocked', () => {
    const correct = verifyAdministration({ scannedPatient: byWristband('62591'), order: orderFor('62591', 'Paracetamol') })
    expect(correct.status).toBe('ok')

    const wrong = verifyAdministration({ scannedPatient: byWristband('41276'), order: orderFor('62591', 'Cefazolin') })
    expect(wrong.alerts).toContain('WRONG_PATIENT')
  })

  it('marks undocumented allergy status separately from a documented empty list', () => {
    expect(byWristband('62591').allergiesDocumented).toBe(true)
    expect(patients.filter((patient) => patient.allergiesDocumented === false)).toHaveLength(0)
  })

  it('gives every patient a unique 6-digit scan password', () => {
    const passwords = patients.map((patient) => patient.scanPassword)
    expect(passwords.every((password) => isValidScanPassword(password))).toBe(true)
    expect(new Set(passwords).size).toBe(patients.length)
  })

  it('uses invalid-looking numeric phone numbers for every seed record', () => {
    for (const patient of patients) {
      expect(patient.phone).toMatch(INVALID_DEMO_PHONE_PATTERN)
      expect(patient.emergencyContact.phone).toMatch(INVALID_DEMO_PHONE_PATTERN)
    }
  })

  it('stores diagnosis and health history for every seed patient', () => {
    for (const patient of patients) {
      expect(patient.diagnosis?.trim().length).toBeGreaterThan(0)
      expect(patient.chiefComplaint?.trim().length).toBeGreaterThan(0)
      expect(patient.presentHealthHistory?.trim().length).toBeGreaterThan(0)
      expect(patient.medicalHistory?.trim().length).toBeGreaterThan(0)
      expect(patient.surgicalHistory?.trim().length).toBeGreaterThan(0)
      expect(patient.familyHistory?.trim().length).toBeGreaterThan(0)
    }
  })

  it('records vitals readings 1 to 3 hours apart', () => {
    for (const patient of patients) {
      expect(patient.vitalsHistory.length).toBeGreaterThanOrEqual(3)
      for (let index = 1; index < patient.vitalsHistory.length; index += 1) {
        const previous = new Date(patient.vitalsHistory[index - 1].date).getTime()
        const current = new Date(patient.vitalsHistory[index].date).getTime()
        const gapHours = (current - previous) / (60 * 60 * 1000)
        expect(gapHours).toBeGreaterThanOrEqual(1)
        expect(gapHours).toBeLessThanOrEqual(3)
      }
    }
  })

  it('provides DOB and emergency contact for printable labels without exposing the scan PIN', () => {
    for (const patient of patients) {
      const summary = toPatientSummary(patient) as ReturnType<typeof toPatientSummary> & { scanPassword?: string }
      expect(summary.dob).toBe(patient.dob)
      expect(summary.emergencyContact).toEqual(patient.emergencyContact)
      expect(summary.scanPassword).toBeUndefined()
    }
  })

  it('warns when allergy status is not documented', () => {
    const undocumented = { ...byWristband('62591'), allergies: [], allergiesDocumented: false }
    const result = verifyAdministration({ scannedPatient: undocumented, order: orderFor('62591', 'Paracetamol') })
    expect(result.alerts).toContain('NO_ALLERGY_DATA')
    expect(result.status).toBe('warning')
    expect(result.requiresOverrideReason).toBe(true)
  })

  it('keeps a documented no-allergy patient safe', () => {
    const documented = { ...byWristband('62591'), allergies: [], allergiesDocumented: true }
    const result = verifyAdministration({ scannedPatient: documented, order: orderFor('62591', 'Paracetamol') })
    expect(result.status).toBe('ok')
    expect(result.alerts).not.toContain('NO_ALLERGY_DATA')
  })
})
