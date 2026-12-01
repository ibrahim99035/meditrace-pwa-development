import { Faker, en } from '@faker-js/faker'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEMO_SCENARIOS } from '../lib/data/demo-scenarios'
import { toPatientSummary, type Allergy, type AllergySeverity, type MedicationOrder, type Patient, type PatientStatus, type PatientSex } from '../lib/data/types'

const faker = new Faker({ locale: [en] })
faker.seed(451028)

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const CONDITIONS = ['Hypertension', 'Asthma', 'Type 2 diabetes', 'Migraine', 'Eczema', 'GERD', 'Hypothyroidism', 'Arthritis', 'COPD', 'Sleep apnea']
const DEPARTMENTS = ['Cardiology', 'General Medicine', 'Dermatology', 'Neurology', 'Pulmonology', 'Endocrinology', 'Orthopedics']
const LABS: Array<[string, number, string, string]> = [
  ['HbA1c', 5.4, '%', '4.0-5.7'],
  ['Total Cholesterol', 174, 'mg/dL', '125-200'],
  ['Creatinine', 0.9, 'mg/dL', '0.6-1.3'],
  ['Hemoglobin', 14.2, 'g/dL', '12.0-17.5'],
  ['TSH', 2.1, 'mIU/L', '0.4-4.0'],
  ['WBC', 7.1, '10^3/uL', '4.0-11.0'],
  ['Glucose (fasting)', 92, 'mg/dL', '70-100'],
  ['ALT', 28, 'U/L', '7-56'],
]

type Drug = { name: string; genericName: string; drugClass: string; dose: string; frequency: string; route: string }

const DRUGS: Drug[] = [
  { name: 'Lisinopril', genericName: 'lisinopril', drugClass: 'ACE inhibitors', dose: '10 mg', frequency: 'Once daily', route: 'PO' },
  { name: 'Metformin', genericName: 'metformin', drugClass: 'Biguanides', dose: '500 mg', frequency: 'Twice daily', route: 'PO' },
  { name: 'Atorvastatin', genericName: 'atorvastatin', drugClass: 'Statins', dose: '20 mg', frequency: 'Once daily', route: 'PO' },
  { name: 'Albuterol inhaler', genericName: 'albuterol', drugClass: 'Beta-2 agonists', dose: '90 mcg', frequency: 'As needed', route: 'INH' },
  { name: 'Omeprazole', genericName: 'omeprazole', drugClass: 'Proton pump inhibitors', dose: '20 mg', frequency: 'Once daily', route: 'PO' },
  { name: 'Amlodipine', genericName: 'amlodipine', drugClass: 'Calcium channel blockers', dose: '5 mg', frequency: 'Once daily', route: 'PO' },
  { name: 'Cetirizine', genericName: 'cetirizine', drugClass: 'Antihistamines', dose: '10 mg', frequency: 'Once daily', route: 'PO' },
  { name: 'Levothyroxine', genericName: 'levothyroxine', drugClass: 'Thyroid hormones', dose: '75 mcg', frequency: 'Once daily, morning', route: 'PO' },
  { name: 'Amoxicillin', genericName: 'amoxicillin', drugClass: 'Penicillins', dose: '500 mg', frequency: 'Three times daily', route: 'PO' },
  { name: 'Cephalexin', genericName: 'cephalexin', drugClass: 'Cephalosporins', dose: '500 mg', frequency: 'Four times daily', route: 'PO' },
  { name: 'Azithromycin', genericName: 'azithromycin', drugClass: 'Macrolides', dose: '250 mg', frequency: 'Once daily', route: 'PO' },
  { name: 'Ibuprofen', genericName: 'ibuprofen', drugClass: 'NSAIDs', dose: '400 mg', frequency: 'Every 6 hours as needed', route: 'PO' },
  { name: 'Acetaminophen', genericName: 'acetaminophen', drugClass: 'Analgesics', dose: '650 mg', frequency: 'Every 6 hours as needed', route: 'PO' },
]

const ALLERGY_CATALOG: Array<{ substance: string; drugClass: string; reaction: string; severity: AllergySeverity }> = [
  { substance: 'Penicillin', drugClass: 'Penicillins', reaction: 'Rash', severity: 'moderate' },
  { substance: 'Amoxicillin', drugClass: 'Penicillins', reaction: 'Hives', severity: 'moderate' },
  { substance: 'Cephalexin', drugClass: 'Cephalosporins', reaction: 'Rash', severity: 'mild' },
  { substance: 'Sulfamethoxazole', drugClass: 'Sulfonamides', reaction: 'Widespread rash', severity: 'severe' },
  { substance: 'Aspirin', drugClass: 'Salicylates', reaction: 'Wheeze', severity: 'moderate' },
  { substance: 'Ibuprofen', drugClass: 'NSAIDs', reaction: 'GI upset', severity: 'mild' },
  { substance: 'Latex', drugClass: 'Unspecified', reaction: 'Contact dermatitis', severity: 'mild' },
  { substance: 'Peanuts', drugClass: 'Unspecified', reaction: 'Anaphylaxis', severity: 'severe' },
  { substance: 'Shellfish', drugClass: 'Unspecified', reaction: 'Hives', severity: 'moderate' },
]

const DAY = 24 * 60 * 60 * 1000
const TODAY = new Date('2026-12-01T12:00:00.000Z')

function dateAgo(days: number) {
  return new Date(TODAY.getTime() - days * DAY).toISOString().slice(0, 10)
}

function isoAgo(days: number) {
  return new Date(TODAY.getTime() - days * DAY).toISOString()
}

function patientId(index: number) {
  return `PT-${String(index + 1).padStart(6, '0')}`
}

function wristbandId(index: number) {
  return `WB-${String(index + 1).padStart(4, '0')}`
}

function chooseAllergies(): Allergy[] {
  const count = faker.number.int({ min: 0, max: 2 })
  return faker.helpers.arrayElements(ALLERGY_CATALOG, count).map((allergy) => ({ ...allergy }))
}

function createPatients(count = 250): Patient[] {
  return Array.from({ length: count }, (_, index) => {
    const sex: PatientSex = faker.helpers.arrayElement(['Female', 'Male', 'Non-binary'])
    const fullName = faker.person.fullName({ sex: sex === 'Non-binary' ? undefined : (sex.toLowerCase() as 'female' | 'male') })
    const age = faker.number.int({ min: 18, max: 88 })
    const countConditions = faker.number.int({ min: 0, max: 4 })
    const chronicConditions = faker.helpers.arrayElements(CONDITIONS, countConditions)
    const history = Array.from({ length: 12 }, (_, month) => ({
      date: dateAgo((11 - month) * 30 + faker.number.int({ min: 1, max: 20 })),
      bloodPressure: `${faker.number.int({ min: 108, max: 164 })}/${faker.number.int({ min: 65, max: 101 })}`,
      heartRate: faker.number.int({ min: 56, max: 102 }),
      temperatureC: Number(faker.number.float({ min: 36.1, max: 37.5 }).toFixed(1)),
      spo2: faker.number.int({ min: 92, max: 100 }),
      weightKg: Number(faker.number.float({ min: 48, max: 104 }).toFixed(1)),
    }))
    const status: PatientStatus = index % 37 === 0 ? 'Critical' : index % 9 === 0 ? 'Follow-up' : index % 31 === 0 ? 'Discharged' : 'Active'
    const medications = faker.helpers.arrayElements(DRUGS, faker.number.int({ min: 1, max: 4 })).map(({ name, dose, frequency, route }) => ({ name, dose, frequency, route }))
    const registeredOn = dateAgo(faker.number.int({ min: 90, max: 1500 }))
    const updatedAt = isoAgo(faker.number.int({ min: 0, max: 30 }))

    return {
      id: patientId(index),
      fullName,
      age,
      dob: faker.date.birthdate({ mode: 'age', min: age, max: age }).toISOString().slice(0, 10),
      sex,
      bloodType: faker.helpers.arrayElement(BLOOD_TYPES),
      phone: faker.phone.number({ style: 'international' }),
      email: faker.internet.email({ firstName: fullName.split(' ')[0], lastName: fullName.split(' ').slice(-1)[0] }).toLowerCase(),
      address: { street: faker.location.streetAddress(), city: faker.location.city(), country: 'EG' },
      allergies: chooseAllergies(),
      chronicConditions,
      wristbandId: wristbandId(index),
      medications,
      vitalsHistory: history,
      recentVisits: Array.from({ length: faker.number.int({ min: 1, max: 4 }) }, () => ({
        date: dateAgo(faker.number.int({ min: 0, max: 300 })),
        doctor: `Dr. ${faker.person.lastName()}`,
        department: faker.helpers.arrayElement(DEPARTMENTS),
        notes: faker.helpers.arrayElement([
          'Routine check-up, no concerns.',
          'Labs ordered; patient advised on diet and exercise.',
          'Reports symptoms improving with treatment.',
          'Referred for further evaluation.',
        ]),
      })).sort((a, b) => b.date.localeCompare(a.date)),
      labResults: faker.helpers.arrayElements(LABS, faker.number.int({ min: 4, max: 8 })).map(([name, base, unit, referenceRange]) => {
        const value = Number((base + faker.number.float({ min: -2.5, max: 2.5 })).toFixed(1))
        const flag: 'normal' | 'high' | 'low' = value > base + 1.5 ? 'high' : value < base - 1.5 ? 'low' : 'normal'
        return { name, value, unit, referenceRange, flag, date: dateAgo(faker.number.int({ min: 0, max: 150 })) }
      }),
      insurance: {
        provider: faker.helpers.arrayElement(['Horizon Care', 'Atlas Health', 'BlueShield Demo', 'Orbit Health']),
        policyNumber: `DEMO-${faker.string.alphanumeric(8).toUpperCase()}`,
        coverage: faker.helpers.arrayElement(['Basic', 'Standard', 'Premium']),
        validUntil: '2028-09-21',
      },
      emergencyContact: {
        name: faker.person.fullName(),
        relation: faker.helpers.arrayElement(['Partner', 'Parent', 'Sibling', 'Child', 'Friend']),
        phone: faker.phone.number({ style: 'international' }),
      },
      status,
      registeredOn,
      updatedAt,
    }
  })
}

function orderFor(patient: Patient, drug: Drug, id: string, status: MedicationOrder['status'] = 'pending', scheduledDays = 0): MedicationOrder {
  return {
    id,
    patientId: patient.id,
    drugName: drug.name,
    genericName: drug.genericName,
    drugClass: drug.drugClass,
    dose: drug.dose,
    route: drug.route,
    frequency: drug.frequency,
    scheduledTime: isoAgo(-scheduledDays),
    prescriber: `Dr. ${faker.person.lastName()}`,
    status,
    createdBy: 'seed',
    createdAt: isoAgo(3),
  }
}

function drugByName(name: string): Drug {
  return DRUGS.find((drug) => drug.name === name) ?? DRUGS[0]
}

function createSeedOrders(patients: Patient[]): MedicationOrder[] {
  let sequence = 0
  const orders: MedicationOrder[] = []

  for (const patient of patients) {
    const medications = patient.medications
    const count = Math.min(medications.length, 4)
    for (let index = 0; index < count; index += 1) {
      sequence += 1
      const medication = medications[index]
      const drug = DRUGS.find((candidate) => candidate.name === medication.name) ?? drugByName('Amlodipine')
      const status: MedicationOrder['status'] = index === 0 && sequence % 29 === 0 ? 'administered' : 'pending'
      orders.push(orderFor(patient, drug, `ORD-${String(sequence).padStart(6, '0')}`, status, (index + 1) * 2))
    }
  }

  return orders
}

function injectDemoScenarios(patients: Patient[], orders: MedicationOrder[]) {
  const penicillin: Allergy = { substance: 'Penicillin', drugClass: 'Penicillins', reaction: 'Rash', severity: 'moderate' }
  const amoxicillin = drugByName('Amoxicillin')

  // Fifteen consecutive patients carry a Penicillin allergy and an Amoxicillin order.
  for (let index = 24; index <= 38; index += 1) {
    const patient = patients[index]
    if (!patient) continue
    if (!patient.allergies.some((allergy) => allergy.substance.toLowerCase() === 'penicillin')) {
      patient.allergies = [...patient.allergies, { ...penicillin }]
    }
    if (!orders.some((order) => order.patientId === patient.id && order.drugName === 'Amoxicillin')) {
      orders.push(orderFor(patient, amoxicillin, `ORD-DEMO-SCN-${index + 1}`, 'pending', 4))
    }
  }

  const correctPatient = patients[0]
  correctPatient.allergies = []
  orders.push(orderFor(correctPatient, drugByName('Amlodipine'), 'ORD-DEMO-OK', 'pending', 1))

  const wrongPatient = patients[24]
  const wrongOrderPatient = patients[25]
  if (wrongPatient) {
    wrongPatient.allergies = wrongPatient.allergies.some((allergy) => allergy.substance === 'Penicillin')
      ? wrongPatient.allergies
      : [...wrongPatient.allergies, { ...penicillin }]
  }
  if (wrongOrderPatient) orders.push(orderFor(wrongOrderPatient, amoxicillin, 'ORD-DEMO-WRONG', 'pending', 2))

  const classPatient = patients[26]
  if (classPatient) {
    classPatient.allergies = classPatient.allergies.some((allergy) => allergy.substance === 'Penicillin')
      ? classPatient.allergies
      : [...classPatient.allergies, { ...penicillin }]
    orders.push(orderFor(classPatient, amoxicillin, 'ORD-DEMO-PCN', 'pending', 3))
  }

  const unknownPatient = patients[27]
  if (unknownPatient) {
    unknownPatient.allergies = unknownPatient.allergies.some((allergy) => allergy.substance === 'Penicillin')
      ? unknownPatient.allergies
      : [...unknownPatient.allergies, { ...penicillin }]
    orders.push(orderFor(unknownPatient, { name: 'Zorbamycin', genericName: 'zorbamycin', drugClass: 'Unknown', dose: '1 g', frequency: 'Once daily', route: 'IV' }, 'ORD-DEMO-UNKNOWN', 'pending', 4))
  }

  const noDataPatient = patients[28]
  if (noDataPatient) {
    noDataPatient.allergies = []
    orders.push(orderFor(noDataPatient, drugByName('Amlodipine'), 'ORD-DEMO-NODATA', 'pending', 5))
  }

  // Keep the scenario definitions and generated data in lockstep.
  for (const scenario of DEMO_SCENARIOS) {
    const patient = patients.find((candidate) => candidate.wristbandId === scenario.wristbandId)
    const order = orders.find((candidate) => candidate.id === scenario.orderId)
    if (!patient || !order) throw new Error(`Demo scenario ${scenario.id} could not be wired to seed data.`)
  }
}

function main() {
  const patients = createPatients()
  const orders = createSeedOrders(patients)
  injectDemoScenarios(patients, orders)

  const offline = patients.map((patient) => ({
    ...toPatientSummary(patient),
    allergies: patient.allergies,
  }))

  const directory = join(process.cwd(), 'lib', 'data')
  mkdirSync(directory, { recursive: true })
  writeFileSync(join(directory, 'seed-full.json'), `${JSON.stringify({ generatedAt: TODAY.toISOString(), patients, orders }, null, 2)}\n`)
  writeFileSync(join(directory, 'seed-offline.json'), `${JSON.stringify(offline, null, 2)}\n`)
  process.stdout.write(`Wrote ${patients.length} patients and ${orders.length} orders.\n`)
}

main()
