import rawCases from './cases.json'
import { normalizeDrugName, resolveDrug } from '../drug-classes'
import { invalidDemoPhone, scanPasswordForNumber } from '../scan-password'
import {
  normalizeSeverity,
  toPatientSummary,
  type Allergy,
  type LabResult,
  type Medication,
  type MedicationOrder,
  type Patient,
  type PatientStatus,
  type PatientSex,
  type VitalsReading,
} from './types'

type RawMedication = {
  name: string
  dose?: string | null
  frequency?: string | null
  route?: string | null
  notes?: string
}

type RawAllergy = {
  substance: string
  alert?: string
  reaction?: string | null
  severity?: string | null
}

type RawLab = {
  name: string
  value: number | string
  unit?: string | null
  referenceRange?: string | null
}

type RawVitals = {
  temperatureC: number
  pulseBpm: number
  respiratoryRate?: number
  bloodPressure?: string | null
  spo2?: string | null
}

type RawCase = {
  id: string
  medicalNumber: string
  name: string
  age: number
  gender: string
  unit: string
  dateOfAdmissionIso: string
  chiefComplaint: string
  finalDiagnosis: string
  medicalHistory: string
  surgicalHistory: string
  familyHistory: string
  presentHealthHistory: string
  drugAllergies: RawAllergy[] | null
  vitalSigns: RawVitals
  labInvestigations: RawLab[]
  medications: RawMedication[]
}

const CASES = rawCases.patients as unknown as RawCase[]

/**
 * Chronic-condition labels derived from each case's medicalHistory. The
 * source files do not carry a structured condition list.
 */
const CONDITIONS: Record<string, string[]> = {
  'case-01': ['Hypertension', 'Ischemic heart disease', 'Congestive heart failure'],
  'case-02': ['Type 2 diabetes'],
  'case-03': [],
  'case-04': ['Type 2 diabetes'],
  'case-05': [],
  'case-06': [],
  'case-07': [],
  'case-08': ['Hypertension', 'Type 2 diabetes'],
  'case-09': ['Bronchial asthma'],
  'case-10': [],
  'case-11': [],
  'case-12': ['Hypertension', 'Type 2 diabetes'],
  'case-13': ['COPD', 'Hypertension'],
  'case-14': ['Type 2 diabetes'],
}

/** Not present in the source files; only non-clinical identifiers are invented. */
const BLOOD_TYPES = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-']

const DEFAULT_RANGES: Record<string, string> = {
  Urea: '15-45',
  Creatinine: '0.6-1.3',
  'Sodium (Na)': '135-145',
  'Sodium (Na⁺)': '135-145',
  'Potassium (K)': '3.5-5.3',
  'Potassium (K⁺)': '3.5-5.3',
  'AST (SGOT)': '10-35',
  'ALT (SGPT)': '0-33',
  BNP: '0-100',
  WBC: '4-11',
  WBCs: '4-11',
  Hgb: '12-17',
  Hemoglobin: '12-17',
  'Hemoglobin (Hgb)': '12-17',
  'Hemoglobin (Hb)': '12-17',
  RBC: '4.5-5.9',
  RBCs: '4.5-5.9',
  PLT: '150-450',
  Platelets: '150-450',
  'Platelets (PLT)': '150-450',
  CRP: '0-5',
  'Random Blood Sugar': '70-140',
  'Random Blood Glucose': '70-140',
  'Total Bilirubin': '0.1-1.2',
  pH: '7.35-7.45',
  'PCO₂': '35-45',
  'HCO₃': '22-26',
  Neutrophils: '40-75',
  Lymphocytes: '20-45',
  ESR: '0-20',
  PT: '11-13.5',
  INR: '0.8-1.2',
  aPTT: '25-35',
  Calcium: '8.5-10.5',
  'Serum Calcium': '8.5-10.5',
  Albumin: '3.5-5.5',
  'Albumin (Serum)': '3.5-5.5',
}

function patientId(index: number): string {
  return `PT-${String(index + 1).padStart(6, '0')}`
}

function orderId(caseIndex: number, medicationIndex: number): string {
  return `ORD-${String(caseIndex + 1).padStart(2, '0')}-${String(medicationIndex + 1).padStart(2, '0')}`
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
}

function parseSpo2(value?: string | null): number | null {
  if (!value) return null
  const match = value.match(/\d+/)
  return match ? Number(match[0]) : null
}

/** Only accepts genuinely numeric lab values; qualitative results are skipped. */
function parseLabValue(value: number | string): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const trimmed = value.trim()
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null
  return Number(trimmed)
}

function parseRange(range: string | undefined): { min: number; max: number } | null {
  if (!range) return null
  const parts = range
    .replace(/[–—]/g, '-')
    .split('-')
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length < 2) return null
  const min = Number(parts[0])
  const max = Number(parts[1])
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null
  return { min, max }
}

function labFlag(name: string, value: number, range: string | undefined): LabResult['flag'] {
  const parsed = parseRange(range)
  if (!parsed) return 'normal'
  // WBC/platelet counts are sometimes written as 11,000 /mm³ instead of 11.0 ×10³/µL.
  const comparable = /wbc|platelet|plt/i.test(name) && value >= 1000 ? value / 1000 : value
  if (comparable < parsed.min) return 'low'
  if (comparable > parsed.max) return 'high'
  return 'normal'
}

const PENICILLIN_ALLERGY: Allergy = {
  substance: 'Penicillin',
  drugClass: 'Penicillins',
  reaction: 'Anaphylaxis',
  severity: 'severe',
}

/** Gaps of 1, 2, and 3 hours from the admission reading. */
const VITAL_OFFSETS_HOURS = [0, 1, 3, 6]

function allergiesFor(raw: RawCase): Allergy[] {
  const existing = (raw.drugAllergies ?? []).map((allergy) => {
    const resolved = resolveDrug(allergy.substance)
    return {
      substance: allergy.substance,
      drugClass: resolved?.drugClass ?? 'Unspecified',
      reaction: allergy.reaction?.trim() || 'Unknown',
      severity: normalizeSeverity(allergy.severity ?? undefined),
    }
  })
  const others = existing.filter(
    (allergy) => !/penicillin/i.test(allergy.substance) && !/penicillin/i.test(allergy.drugClass),
  )
  return [PENICILLIN_ALLERGY, ...others]
}

function adjustedBloodPressure(base: string | null | undefined, index: number, step: number): string {
  const parts = base?.trim().match(/^(\d{2,3})\s*\/\s*(\d{2,3})$/)
  if (!parts) return base?.trim() || 'Not recorded'
  const shifts = [
    [0, 0],
    [-3, -2],
    [2, 1],
    [-2, -1],
  ]
  const [systolicShift, diastolicShift] = shifts[(index + step) % shifts.length]
  const systolic = Math.min(190, Math.max(80, Number(parts[1]) + systolicShift))
  const diastolic = Math.min(120, Math.max(50, Number(parts[2]) + diastolicShift))
  return `${systolic}/${diastolic}`
}

function vitalsFor(raw: RawCase, index: number): VitalsReading[] {
  const admissionTime = new Date(`${raw.dateOfAdmissionIso}T08:00:00.000Z`).getTime()
  const baseSpo2 = parseSpo2(raw.vitalSigns.spo2)
  return VITAL_OFFSETS_HOURS.map((offsetHours, step) => {
    const heartRateShift = [0, -2, 4, 1][(index + step) % 4]
    const temperatureShift = [0, 0.1, 0.2, 0.1][(index + step) % 4]
    return {
      date: new Date(admissionTime + offsetHours * 60 * 60 * 1000).toISOString(),
      bloodPressure: adjustedBloodPressure(raw.vitalSigns.bloodPressure, index, step),
      heartRate: Math.max(40, raw.vitalSigns.pulseBpm + heartRateShift),
      temperatureC: Number((raw.vitalSigns.temperatureC + temperatureShift).toFixed(1)),
      spo2: baseSpo2 === null ? null : Math.min(100, Math.max(80, baseSpo2 + [0, -1, 0, -1][(index + step) % 4])),
      weightKg: null,
    }
  })
}

function labsFor(raw: RawCase): LabResult[] {
  return raw.labInvestigations.flatMap((lab) => {
    const value = parseLabValue(lab.value)
    if (value === null) return []
    const referenceRange = lab.referenceRange ?? DEFAULT_RANGES[lab.name] ?? '—'
    return [
      {
        name: lab.name,
        value,
        unit: lab.unit ?? '',
        referenceRange,
        flag: labFlag(lab.name, value, referenceRange),
        date: raw.dateOfAdmissionIso,
      },
    ]
  })
}

function medicationsFor(raw: RawCase): Medication[] {
  return raw.medications.map((medication) => ({
    name: medication.name,
    dose: medication.dose?.trim() || 'As prescribed',
    frequency: medication.frequency?.trim() || 'As prescribed',
    route: medication.route?.trim() || 'As prescribed',
  }))
}

export function buildCasePatients(): Patient[] {
  return CASES.map((raw, index) => {
    const sex: PatientSex = raw.gender === 'Male' ? 'Male' : 'Female'
    const status: PatientStatus = raw.unit.toLowerCase().includes('icu') ? 'Critical' : 'Active'
    return {
      id: patientId(index),
      fullName: raw.name,
      age: raw.age,
      dob: `${Number(raw.dateOfAdmissionIso.slice(0, 4)) - raw.age}-01-01`,
      sex,
      bloodType: BLOOD_TYPES[index % BLOOD_TYPES.length],
      phone: invalidDemoPhone(index + 1),
      email: `${slug(raw.name)}@example.test`,
      address: { street: 'Not recorded', city: 'Cairo', country: 'EG' },
      allergies: allergiesFor(raw),
      allergiesDocumented: true,
      chronicConditions: CONDITIONS[raw.id] ?? [],
      diagnosis: raw.finalDiagnosis,
      chiefComplaint: raw.chiefComplaint,
      presentHealthHistory: raw.presentHealthHistory,
      medicalHistory: raw.medicalHistory,
      surgicalHistory: raw.surgicalHistory,
      familyHistory: raw.familyHistory,
      scanPassword: scanPasswordForNumber(index + 1),
      wristbandId: raw.medicalNumber,
      medications: medicationsFor(raw),
      vitalsHistory: vitalsFor(raw, index),
      recentVisits: [
        {
          date: raw.dateOfAdmissionIso,
          doctor: 'Admitting physician',
          department: raw.unit,
          notes: `${raw.finalDiagnosis}. ${raw.chiefComplaint}`,
        },
      ],
      labResults: labsFor(raw),
      insurance: {
        provider: 'Demo Health',
        policyNumber: `CASE-${raw.medicalNumber}`,
        coverage: 'Standard',
        validUntil: '2028-12-31',
      },
      emergencyContact: {
        name: 'Family contact',
        relation: 'Relative',
        phone: invalidDemoPhone(index + 1, true),
      },
      status,
      registeredOn: raw.dateOfAdmissionIso,
      updatedAt: `${raw.dateOfAdmissionIso}T12:00:00.000Z`,
    }
  })
}

export function buildCaseOrders(patients: Patient[] = buildCasePatients()): MedicationOrder[] {
  const orders: MedicationOrder[] = []

  CASES.forEach((raw, caseIndex) => {
    const patient = patients[caseIndex]
    raw.medications.forEach((medication, medicationIndex) => {
      const resolved = resolveDrug(medication.name)
      orders.push({
        id: orderId(caseIndex, medicationIndex),
        patientId: patient.id,
        drugName: medication.name,
        genericName: resolved?.normalized ?? normalizeDrugName(medication.name),
        drugClass: resolved?.drugClass ?? 'Unknown',
        dose: medication.dose?.trim() || 'As prescribed',
        route: medication.route?.trim() || 'As prescribed',
        frequency: medication.frequency?.trim() || 'As prescribed',
        scheduledTime: `${raw.dateOfAdmissionIso}T08:00:00.000Z`,
        prescriber: 'Admitting physician',
        status: 'pending',
        createdBy: 'seed',
        createdAt: `${raw.dateOfAdmissionIso}T07:00:00.000Z`,
      })
    })
  })

  return orders
}

export function buildOfflinePatients(patients: Patient[] = buildCasePatients()) {
  return patients.map((patient) => ({
    ...toPatientSummary(patient),
    allergies: patient.allergies,
    allergiesDocumented: patient.allergiesDocumented,
  }))
}

export const CASE_COUNT = CASES.length
