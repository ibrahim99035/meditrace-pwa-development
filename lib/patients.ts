import { and, count, desc, eq, ne, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { meditracePatients } from '@/lib/db/schema'
import { seedPatients } from '@/lib/data/patients'
import { normalizeAllergies, normalizePatient, toPatientSummary, type Patient, type PatientSummary } from '@/lib/data/types'
import { getOrdersForPatient, insertPatientOrders } from '@/lib/orders'
import { patientInputSchema, type PatientInput } from '@/lib/patient-schema'
import { scanPasswordForNumber } from '@/lib/scan-password'
import { normalizeWristband } from '@/lib/wristband'

type PatientRow = typeof meditracePatients.$inferSelect

export type PatientSummaryFilters = {
  q?: string
  status?: string
  blood?: string
  department?: string
  page?: number
  pageSize?: number
}

export type DashboardStats = {
  total: number
  active: number
  followUp: number
  critical: number
  discharged: number
  averageAge: number
  bloodCounts: Array<{ type: string; count: number }>
  recent: PatientSummary[]
}

function fromRow(row: PatientRow): Patient {
  const createdAt = row.createdAt.toISOString()
  const payload = normalizePatient({
    ...row.payload,
    wristbandId: row.wristbandId ?? undefined,
    isNew: true,
    registeredOn: row.payload.registeredOn ?? createdAt.slice(0, 10),
    updatedAt: row.payload.updatedAt ?? createdAt,
  })
  return { ...payload, isNew: true }
}

function isWristbandUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const candidate = error as { code?: string; constraint?: string }
  return candidate.code === '23505' && Boolean(candidate.constraint?.toLowerCase().includes('wristband'))
}

export function toSummary(patient: Patient): PatientSummary {
  return toPatientSummary(patient)
}

export async function getNewPatients(): Promise<Patient[]> {
  const rows = await db.select().from(meditracePatients).orderBy(desc(meditracePatients.createdAt))
  return rows.map(fromRow)
}

export async function getAllPatients(): Promise<Patient[]> {
  try {
    return [...seedPatients, ...(await getNewPatients())]
  } catch {
    // The classroom demo must stay usable even if the database is unavailable
    // or the production migration has not been applied yet.
    return seedPatients
  }
}

export async function getPatientById(id: string): Promise<Patient | undefined> {
  if (!/^PT-\d{6}$/.test(id)) return undefined
  const seeded = seedPatients.find((patient) => patient.id === id)
  if (seeded) return seeded
  const [row] = await db.select().from(meditracePatients).where(eq(meditracePatients.id, id)).limit(1)
  return row ? fromRow(row) : undefined
}

export async function getPatientByWristband(wristband: string): Promise<Patient | undefined> {
  const normalized = normalizeWristband(wristband)
  if (!normalized) return undefined

  const seeded = seedPatients.find((patient) => patient.wristbandId === normalized)
  if (seeded) return seeded

  const rows = await db
    .select()
    .from(meditracePatients)
    .where(sql`lower(btrim(${meditracePatients.wristbandId})) = ${normalized.toLowerCase()}`)
    .limit(2)

  if (rows.length > 1) throw new Error('AMBIGUOUS_WRISTBAND')
  return rows[0] ? fromRow(rows[0]) : undefined
}

/** Resolves either a PT- patient id or a wristband number. */
export async function getPatientByWristbandOrId(value: string): Promise<Patient | undefined> {
  return (await getPatientById(value)) ?? (await getPatientByWristband(value))
}

export async function isWristbandTaken(wristband: string, excludeId?: string): Promise<boolean> {
  const normalized = normalizeWristband(wristband)
  if (!normalized) return false

  if (seedPatients.some((patient) => patient.wristbandId === normalized && patient.id !== excludeId)) return true

  const [row] = await db
    .select({ value: count() })
    .from(meditracePatients)
    .where(
      and(
        sql`lower(btrim(${meditracePatients.wristbandId})) = ${normalized.toLowerCase()}`,
        excludeId ? ne(meditracePatients.id, excludeId) : undefined,
      ),
    )
  return Number(row?.value ?? 0) > 0
}

export async function createPatient(input: PatientInput, userId: string): Promise<Patient> {
  const valid = patientInputSchema.parse(input)
  const wristband = normalizeWristband(valid.wristbandId)
  if (wristband && await isWristbandTaken(wristband)) throw new Error('WRISTBAND_TAKEN')

  try {
    return await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(723017)`)
      const [total] = await tx.select({ value: count() }).from(meditracePatients)
      if (Number(total.value) >= 500) throw new Error('PATIENT_LIMIT')

      const result = await tx.execute(sql`SELECT nextval('meditrace_patient_number_seq')::integer AS number`)
      const patientNumber = Number((result as unknown as { rows: Array<{ number: number }> }).rows[0]?.number)
      if (!Number.isInteger(patientNumber) || patientNumber < 251) throw new Error('PATIENT_SEQUENCE_INVALID')

      const now = new Date()
      const id = `PT-${String(patientNumber).padStart(6, '0')}`
      const patient: Patient = {
        id,
        fullName: valid.fullName,
        age: valid.age,
        dob: valid.dob,
        sex: valid.sex,
        bloodType: valid.bloodType,
        phone: valid.phone,
        email: valid.email,
        address: valid.address,
        allergies: normalizeAllergies(valid.allergies),
        chronicConditions: valid.chronicConditions,
        diagnosis: valid.diagnosis,
        chiefComplaint: valid.chiefComplaint,
        presentHealthHistory: valid.presentHealthHistory,
        medicalHistory: valid.medicalHistory,
        surgicalHistory: valid.surgicalHistory,
        familyHistory: valid.familyHistory,
        scanPassword: scanPasswordForNumber(patientNumber),
        medications: valid.medications,
        vitalsHistory: [],
        recentVisits: [],
        labResults: [],
        insurance: {
          provider: valid.insurance.provider || 'Not provided',
          policyNumber: valid.insurance.policyNumber || 'Not provided',
          coverage: valid.insurance.coverage || 'Not provided',
          validUntil: valid.insurance.validUntil || 'Not provided',
        },
        emergencyContact: {
          name: valid.emergencyContact.name || 'Not provided',
          relation: valid.emergencyContact.relation || 'Not provided',
          phone: valid.emergencyContact.phone || 'Not provided',
        },
        status: 'Active',
        wristbandId: wristband,
        isNew: true,
        registeredOn: now.toISOString().slice(0, 10),
        updatedAt: now.toISOString(),
      }

      await tx.insert(meditracePatients).values({
        id,
        patientNumber,
        wristbandId: wristband ?? null,
        payload: patient,
        createdBy: userId,
      })
      await insertPatientOrders(tx, id, valid.medications, userId)
      return patient
    })
  } catch (error) {
    if (isWristbandUniqueViolation(error)) throw new Error('WRISTBAND_TAKEN')
    throw error
  }
}

export async function updatePatient(id: string, input: PatientInput, userId = 'care-team'): Promise<Patient | undefined> {
  if (seedPatients.some((patient) => patient.id === id)) throw new Error('SEED_PATIENT_READ_ONLY')
  const valid = patientInputSchema.parse(input)
  const existing = await getPatientById(id)
  if (!existing?.isNew) return undefined

  const wristband = normalizeWristband(valid.wristbandId) ?? existing.wristbandId
  if (wristband && await isWristbandTaken(wristband, id)) throw new Error('WRISTBAND_TAKEN')

  try {
    return await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(723017)`)
      const now = new Date()
      const patient: Patient = {
        ...existing,
        ...valid,
        id: existing.id,
        allergies: normalizeAllergies(valid.allergies),
        wristbandId: wristband,
        isNew: true,
        registeredOn: existing.registeredOn,
        updatedAt: now.toISOString(),
      }

      const rows = await tx
        .update(meditracePatients)
        .set({ payload: patient, wristbandId: wristband ?? null })
        .where(eq(meditracePatients.id, id))
        .returning({ id: meditracePatients.id })
      if (!rows.length) return undefined

      // Keep pending orders in step with the edited medication list while
      // preserving administered/held history.
      await tx.execute(sql`DELETE FROM meditrace_orders WHERE patient_id = ${id} AND status = 'pending'`)
      await insertPatientOrders(tx, id, valid.medications, userId)
      return patient
    })
  } catch (error) {
    if (isWristbandUniqueViolation(error)) throw new Error('WRISTBAND_TAKEN')
    throw error
  }
}

export async function deletePatient(id: string) {
  if (seedPatients.some((patient) => patient.id === id)) throw new Error('SEED_PATIENT_READ_ONLY')
  const rows = await db.delete(meditracePatients).where(eq(meditracePatients.id, id)).returning({ id: meditracePatients.id })
  return rows.length > 0
}

export async function listPatientSummaries(filters: PatientSummaryFilters = {}): Promise<{ items: PatientSummary[]; total: number; page: number; pageSize: number }> {
  const all = (await getAllPatients()).map(toSummary)
  const query = filters.q?.trim().toLowerCase() ?? ''
  const filtered = all.filter((patient) => {
    const matchesQuery = !query || `${patient.fullName} ${patient.id} ${patient.wristbandId ?? ''} ${patient.chronicConditions.join(' ')}`.toLowerCase().includes(query)
    return (
      matchesQuery &&
      (!filters.status || filters.status === 'All statuses' || patient.status === filters.status) &&
      (!filters.blood || filters.blood === 'All blood types' || patient.bloodType === filters.blood) &&
      (!filters.department || filters.department === 'All departments' || patient.department === filters.department)
    )
  })

  filtered.sort((left, right) => (right.lastVisit ?? '').localeCompare(left.lastVisit ?? '') || left.fullName.localeCompare(right.fullName))

  const page = Math.max(1, Math.floor(filters.page ?? 1))
  const pageSize = Math.min(500, Math.max(1, Math.floor(filters.pageSize ?? 50)))
  const start = (page - 1) * pageSize
  return { items: filtered.slice(start, start + pageSize), total: filtered.length, page, pageSize }
}

export async function getPatientSummaries(): Promise<PatientSummary[]> {
  return (await getAllPatients()).map(toSummary)
}

export async function getPatientCount(): Promise<number> {
  return (await getAllPatients()).length
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const summaries = await getPatientSummaries()
  const bloodTypes = ['A+', 'O+', 'B+', 'AB+', 'A-', 'O-']
  return {
    total: summaries.length,
    active: summaries.filter((patient) => patient.status === 'Active').length,
    followUp: summaries.filter((patient) => patient.status === 'Follow-up').length,
    critical: summaries.filter((patient) => patient.status === 'Critical').length,
    discharged: summaries.filter((patient) => patient.status === 'Discharged').length,
    averageAge: summaries.length ? Math.round(summaries.reduce((sum, patient) => sum + patient.age, 0) / summaries.length) : 0,
    bloodCounts: bloodTypes.map((type) => ({ type, count: summaries.filter((patient) => patient.bloodType === type).length })),
    recent: [...summaries].filter((patient) => patient.lastVisit).sort((left, right) => (right.lastVisit ?? '').localeCompare(left.lastVisit ?? '')).slice(0, 5),
  }
}

export async function getPatientSummaryByWristband(wristband: string): Promise<PatientSummary | undefined> {
  const patient = await getPatientByWristband(wristband)
  return patient ? toSummary(patient) : undefined
}

export async function getPatientSummaryById(id: string): Promise<PatientSummary | undefined> {
  const patient = await getPatientById(id)
  return patient ? toSummary(patient) : undefined
}

export async function searchPatientLookup(query: string, limit = 10): Promise<PatientSummary[]> {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return []
  const summaries = await getPatientSummaries()
  return summaries
    .filter((patient) => `${patient.fullName} ${patient.id} ${patient.wristbandId ?? ''}`.toLowerCase().includes(normalized))
    .slice(0, limit)
}

export async function getPatientDetail(id: string): Promise<Patient | undefined> {
  const patient = await getPatientById(id)
  if (!patient) return undefined
  if (!patient.isNew) return patient

  // Merge DB orders into the patient's medication list so the detail page and
  // verify flow always see the authoritative orders.
  try {
    const orders = await getOrdersForPatient(id)
    if (orders.length) {
      return {
        ...patient,
        medications: orders.map((order) => ({
          name: order.drugName,
          dose: order.dose,
          frequency: order.frequency,
          route: order.route,
        })),
      }
    }
  } catch {
    // Orders are supplemental; return the patient without them on failure.
  }
  return patient
}

