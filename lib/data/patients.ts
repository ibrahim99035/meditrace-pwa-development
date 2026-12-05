import seedFull from './seed-full.json'
import seedOffline from './seed-offline.json'
import { normalizePatient, type Allergy, type MedicationOrder, type Patient, type PatientSummary } from './types'

export type OfflinePatient = PatientSummary & { allergies: Allergy[]; allergiesDocumented?: boolean }

const rawPatients = seedFull.patients as unknown as Patient[]
const rawOrders = seedFull.orders as unknown as MedicationOrder[]
const rawOffline = seedOffline as unknown as OfflinePatient[]

/** Server-side full seed records. Never import this module from a client component. */
export const patients: Patient[] = rawPatients.map(normalizePatient)
export const seedPatients: Patient[] = patients
export const seedOrders: MedicationOrder[] = rawOrders
export const offlinePatients: OfflinePatient[] = rawOffline.map((patient) => ({
  ...patient,
  allergies: patient.allergies ?? [],
}))
export const departmentsList = [
  'Medical Unit',
  'Surgical Unit',
  'Pediatric Unit',
  'Orthopedic Unit',
  'Medical Intensive Care Unit (ICU)',
  'ICU',
  'Medical-Surgical Ward',
  'Medicine (Male and Female)',
]
export const bloodTypesList = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

export type { Patient, PatientSummary, MedicationOrder, Allergy }
