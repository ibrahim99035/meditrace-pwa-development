import { describe, expect, it } from 'vitest'
import { buildCaseOrders, buildCasePatients } from '../lib/data/cases'
import { verifyAdministration } from '../lib/verification'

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

  it('keeps Omar as the documented Penicillin allergy case', () => {
    const omar = byWristband('62591')
    expect(omar.allergies).toEqual([expect.objectContaining({ substance: 'Penicillin', drugClass: 'Penicillins' })])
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
    expect(patients.filter((patient) => patient.allergiesDocumented === false)).toHaveLength(11)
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
