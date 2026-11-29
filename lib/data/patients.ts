import { Faker, en } from '@faker-js/faker'

export type PatientStatus = 'Active' | 'Follow-up' | 'Critical' | 'Discharged'
export type PatientAllergy = string | { name: string; drugClass?: string }
export type Patient = {
  id: string; fullName: string; age: number; dob: string; sex: 'Female' | 'Male' | 'Non-binary'; bloodType: string; phone: string; email: string
  address: { street: string; city: string; country: string }; allergies: PatientAllergy[]; chronicConditions: string[]
  isNew?: boolean; wristbandId?: string
  medications: { name: string; dose: string; frequency: string }[]
  vitalsHistory: { date: string; bloodPressure: string; heartRate: number; temperatureC: number; spo2: number; weightKg: number }[]
  recentVisits: { date: string; doctor: string; department: string; notes: string }[]
  labResults: { name: string; value: number; unit: string; referenceRange: string; flag: 'normal' | 'high' | 'low'; date: string }[]
  insurance: { provider: string; policyNumber: string; coverage: string; validUntil: string }
  emergencyContact: { name: string; relation: string; phone: string }; status: PatientStatus
}
const faker = new Faker({ locale: [en] })
const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const conditions = ['Hypertension', 'Asthma', 'Type 2 diabetes', 'Migraine', 'Eczema', 'GERD', 'Hypothyroidism', 'Arthritis', 'COPD', 'Sleep apnea']
const medications = [['Lisinopril', '10 mg', 'Once daily'], ['Metformin', '500 mg', 'Twice daily'], ['Atorvastatin', '20 mg', 'Once daily'], ['Albuterol inhaler', '90 mcg', 'As needed'], ['Omeprazole', '20 mg', 'Once daily'], ['Amlodipine', '5 mg', 'Once daily'], ['Cetirizine', '10 mg', 'Once daily'], ['Levothyroxine', '75 mcg', 'Once daily, morning']]
const departments = ['Cardiology', 'General Medicine', 'Dermatology', 'Neurology', 'Pulmonology', 'Endocrinology', 'Orthopedics']
const labs = [['HbA1c', 5.4, '%', '4.0–5.7'], ['Total Cholesterol', 174, 'mg/dL', '125–200'], ['Creatinine', 0.9, 'mg/dL', '0.6–1.3'], ['Hemoglobin', 14.2, 'g/dL', '12.0–17.5'], ['TSH', 2.1, 'mIU/L', '0.4–4.0'], ['WBC', 7.1, '10³/µL', '4.0–11.0'], ['Glucose (fasting)', 92, 'mg/dL', '70–100'], ['ALT', 28, 'U/L', '7–56']]
const dateAgo = (months: number, day: number) => { const d = new Date(2026, 10 - months, day); return d.toISOString().slice(0, 10) }
export function createPatients(count = 250): Patient[] {
  faker.seed(451028)
  return Array.from({ length: count }, (_, index) => {
    const sex = faker.helpers.arrayElement(['Female', 'Male', 'Non-binary'] as const)
    const fullName = faker.person.fullName({ sex: sex === 'Non-binary' ? undefined : sex.toLowerCase() as 'female' | 'male' })
    const age = faker.number.int({ min: 18, max: 88 })
    const countConditions = faker.number.int({ min: 0, max: 4 })
    const chronicConditions = faker.helpers.arrayElements(conditions, countConditions)
    const history = Array.from({ length: 12 }, (_, month) => ({ date: dateAgo(11 - month, faker.number.int({ min: 1, max: 27 })), bloodPressure: `${faker.number.int({ min: 108, max: 164 })}/${faker.number.int({ min: 65, max: 101 })}`, heartRate: faker.number.int({ min: 56, max: 102 }), temperatureC: Number(faker.number.float({ min: 36.1, max: 37.5 }).toFixed(1)), spo2: faker.number.int({ min: 92, max: 100 }), weightKg: Number(faker.number.float({ min: 48, max: 104 }).toFixed(1)) }))
    const status: PatientStatus = index % 37 === 0 ? 'Critical' : index % 9 === 0 ? 'Follow-up' : index % 31 === 0 ? 'Discharged' : 'Active'
    return {
      id: `PT-${String(index + 1).padStart(6, '0')}`, fullName, age,
      dob: faker.date.birthdate({ mode: 'age', min: age, max: age }).toISOString().slice(0, 10), sex,
      bloodType: faker.helpers.arrayElement(bloodTypes), phone: faker.phone.number({ style: 'international' }), email: faker.internet.email({ firstName: fullName.split(' ')[0], lastName: fullName.split(' ').slice(-1)[0] }).toLowerCase(),
      address: { street: faker.location.streetAddress(), city: faker.location.city(), country: 'EG' },
      allergies: faker.helpers.arrayElements(['Penicillin', 'Peanuts', 'Shellfish', 'Latex', 'None known'], faker.number.int({ min: 0, max: 2 })).filter((a) => a !== 'None known'),
      chronicConditions, medications: faker.helpers.arrayElements(medications, faker.number.int({ min: 1, max: 4 })).map(([name, dose, frequency]) => ({ name, dose, frequency })),
      vitalsHistory: history,
      recentVisits: Array.from({ length: faker.number.int({ min: 1, max: 4 }) }, (_, n) => ({ date: dateAgo(faker.number.int({ min: 0, max: 10 }), faker.number.int({ min: 1, max: 27 })), doctor: `Dr. ${faker.person.lastName()}`, department: faker.helpers.arrayElement(departments), notes: faker.helpers.arrayElement(['Routine check-up, no concerns.', 'Labs ordered; patient advised on diet and exercise.', 'Reports symptoms improving with treatment.', 'Referred for further evaluation.']) })).sort((a, b) => b.date.localeCompare(a.date)),
      labResults: faker.helpers.arrayElements(labs, faker.number.int({ min: 4, max: 8 })).map(([name, base, unit, referenceRange]) => { const value = Number((Number(base) + faker.number.float({ min: -2.5, max: 2.5 })).toFixed(1)); const flag = value > Number(base) + 1.5 ? 'high' : value < Number(base) - 1.5 ? 'low' : 'normal'; return { name: String(name), value, unit: String(unit), referenceRange: String(referenceRange), flag: flag as 'normal' | 'high' | 'low', date: dateAgo(faker.number.int({ min: 0, max: 5 }), faker.number.int({ min: 1, max: 27 })) } }),
      insurance: { provider: faker.helpers.arrayElement(['Horizon Care', 'Atlas Health', 'BlueShield Demo', 'Orbit Health']), policyNumber: `DEMO-${faker.string.alphanumeric(8).toUpperCase()}`, coverage: faker.helpers.arrayElement(['Basic', 'Standard', 'Premium']), validUntil: '2028-09-21' },
      emergencyContact: { name: faker.person.fullName(), relation: faker.helpers.arrayElement(['Partner', 'Parent', 'Sibling', 'Child', 'Friend']), phone: faker.phone.number({ style: 'international' }) }, status,
    }
  })
}
export const patients = createPatients()
export const departmentsList = departments
export const bloodTypesList = bloodTypes
