import { scanPasswordFromPatientId } from '../scan-password'

export type PatientStatus = 'Active' | 'Follow-up' | 'Critical' | 'Discharged'
export type PatientSex = 'Female' | 'Male' | 'Non-binary'
export type AllergySeverity = 'mild' | 'moderate' | 'severe' | 'unknown'
export type OrderStatus = 'pending' | 'administered' | 'held' | 'cancelled'

export type Allergy = {
  substance: string
  drugClass: string
  reaction: string
  severity: AllergySeverity
}

/** Accepted shape for records written before the structured allergy model. */
export type LegacyAllergy =
  | string
  | {
      name?: string
      substance?: string
      drugClass?: string
      reaction?: string
      severity?: string
    }

export type Medication = {
  name: string
  dose: string
  frequency: string
  route?: string
}

export type VitalsReading = {
  date: string
  bloodPressure: string
  heartRate: number
  temperatureC: number
  spo2: number | null
  weightKg: number | null
}

export type RecentVisit = {
  date: string
  doctor: string
  department: string
  notes: string
}

export type LabResult = {
  name: string
  value: number
  unit: string
  referenceRange: string
  flag: 'normal' | 'high' | 'low'
  date: string
}

export type Insurance = {
  provider: string
  policyNumber: string
  coverage: string
  validUntil: string
}

export type EmergencyContact = {
  name: string
  relation: string
  phone: string
}

export type Patient = {
  id: string
  fullName: string
  age: number
  dob: string
  sex: PatientSex
  bloodType: string
  phone: string
  email: string
  address: { street: string; city: string; country: string }
  allergies: Allergy[]
  /** False when the source case did not document allergy status (distinct from an empty list). */
  allergiesDocumented?: boolean
  chronicConditions: string[]
  diagnosis?: string
  chiefComplaint?: string
  presentHealthHistory?: string
  medicalHistory?: string
  surgicalHistory?: string
  familyHistory?: string
  /** 6-digit password required after a wristband lookup in Scan and Verify. */
  scanPassword?: string
  isNew?: boolean
  wristbandId?: string
  medications: Medication[]
  vitalsHistory: VitalsReading[]
  recentVisits: RecentVisit[]
  labResults: LabResult[]
  insurance: Insurance
  emergencyContact: EmergencyContact
  status: PatientStatus
  registeredOn: string
  updatedAt: string
}

export type PatientSummary = {
  id: string
  fullName: string
  age: number
  dob: string
  sex: PatientSex
  bloodType: string
  status: PatientStatus
  wristbandId?: string
  isNew?: boolean
  chronicConditions: string[]
  allergies?: Allergy[]
  allergiesDocumented?: boolean
  emergencyContact: EmergencyContact
  department?: string
  lastVisit?: string
  registeredOn: string
  updatedAt: string
  address?: { street: string; city: string; country: string }
}

export type MedicationOrder = {
  id: string
  patientId: string
  drugName: string
  genericName: string
  drugClass: string
  dose: string
  route: string
  frequency: string
  scheduledTime: string
  prescriber: string
  status: OrderStatus
  createdBy: string
  createdAt: string
}

export type DemoScenario = {
  id: string
  label: string
  description: string
  wristbandId: string
  orderId: string
  expected: string
  /** Fixed demo PIN for the scenario's seed patient so quick demos stay one-click. */
  scanPassword?: string
}

const SEVERITIES: AllergySeverity[] = ['mild', 'moderate', 'severe', 'unknown']

export function normalizeSeverity(value: string | undefined): AllergySeverity {
  const normalized = value?.trim().toLowerCase()
  return SEVERITIES.includes(normalized as AllergySeverity) ? (normalized as AllergySeverity) : 'unknown'
}

export function normalizeAllergy(raw: LegacyAllergy | Allergy): Allergy {
  if (typeof raw === 'string') {
    const substance = raw.trim()
    return { substance: substance || 'Unknown', drugClass: 'Unspecified', reaction: 'Unknown', severity: 'unknown' }
  }

  const candidate = raw as { name?: string; substance?: string; drugClass?: string; reaction?: string; severity?: string }
  const substance = (candidate.substance ?? candidate.name ?? '').trim()
  return {
    substance: substance || 'Unknown',
    drugClass: (candidate.drugClass ?? 'Unspecified').trim() || 'Unspecified',
    reaction: (candidate.reaction ?? 'Unknown').trim() || 'Unknown',
    severity: normalizeSeverity(candidate.severity),
  }
}

export function normalizeAllergies(raw: Array<LegacyAllergy | Allergy> | null | undefined): Allergy[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map(normalizeAllergy)
    .filter((allergy) => allergy.substance.toLowerCase() !== 'none known')
}

export function toPatientSummary(patient: Patient): PatientSummary {
  return {
    id: patient.id,
    fullName: patient.fullName,
    age: patient.age,
    dob: patient.dob,
    sex: patient.sex,
    bloodType: patient.bloodType,
    status: patient.status,
    wristbandId: patient.wristbandId,
    isNew: patient.isNew,
    chronicConditions: patient.chronicConditions,
    allergies: patient.allergies,
    allergiesDocumented: patient.allergiesDocumented,
    emergencyContact: patient.emergencyContact,
    department: patient.recentVisits[0]?.department,
    lastVisit: patient.recentVisits[0]?.date,
    registeredOn: patient.registeredOn,
    updatedAt: patient.updatedAt,
    address: patient.address,
  }
}

/**
 * Normalizes a stored patient payload, including rows written before
 * registeredOn/updatedAt, clinical history, scan passwords, and structured
 * allergies existed.
 */
export function normalizePatient(
  raw: Omit<Patient, 'allergies' | 'registeredOn' | 'updatedAt'> & {
    allergies?: Array<LegacyAllergy | Allergy>
    registeredOn?: string
    updatedAt?: string
  },
): Patient {
  const now = new Date().toISOString()
  return {
    ...raw,
    allergies: normalizeAllergies(raw.allergies),
    diagnosis: raw.diagnosis ?? '',
    chiefComplaint: raw.chiefComplaint ?? '',
    presentHealthHistory: raw.presentHealthHistory ?? '',
    medicalHistory: raw.medicalHistory ?? '',
    surgicalHistory: raw.surgicalHistory ?? '',
    familyHistory: raw.familyHistory ?? '',
    scanPassword: raw.scanPassword ?? scanPasswordFromPatientId(raw.id),
    registeredOn: raw.registeredOn ?? raw.dob ?? now,
    updatedAt: raw.updatedAt ?? raw.registeredOn ?? now,
  }
}
