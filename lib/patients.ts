import { and, count, desc, eq, or } from 'drizzle-orm'
import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { meditracePatients } from '@/lib/db/schema'
import { patients as seedPatients, type Patient } from '@/lib/data/patients'
import { patientInputSchema, type PatientInput } from '@/lib/patient-schema'

export async function getNewPatients(): Promise<Patient[]> {
  const rows = await db.select().from(meditracePatients).orderBy(desc(meditracePatients.createdAt))
  return rows.map(({ payload, wristbandId }) => ({ ...payload, wristbandId: wristbandId ?? undefined, isNew: true }))
}

export async function getPatients(): Promise<Patient[]> {
  return [...seedPatients, ...await getNewPatients()]
}

export async function getPatientById(id: string): Promise<Patient | undefined> {
  const seed = seedPatients.find((patient) => patient.id === id || patient.wristbandId === id)
  if (seed) return seed
  const [row] = await db.select().from(meditracePatients).where(or(eq(meditracePatients.id, id), eq(meditracePatients.wristbandId, id))).limit(1)
  return row ? { ...row.payload, wristbandId: row.wristbandId ?? undefined, isNew: true } : undefined
}

export async function createPatient(input: PatientInput, userId: string): Promise<Patient> {
  const valid = patientInputSchema.parse(input)
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(723017)`)
    const [total] = await tx.select({ value: count() }).from(meditracePatients)
    if (Number(total.value) >= 500) throw new Error('PATIENT_LIMIT')
    const result = await tx.execute(sql`SELECT nextval('meditrace_patient_number_seq')::integer AS number`)
    const patientNumber = Number((result as unknown as { rows: Array<{ number: number }> }).rows[0]?.number)
    if (!Number.isInteger(patientNumber) || patientNumber < 251) throw new Error('PATIENT_SEQUENCE_INVALID')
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
      allergies: valid.allergies,
      chronicConditions: valid.chronicConditions,
      medications: valid.medications,
      vitalsHistory: [],
      recentVisits: [],
      labResults: [],
      insurance: { provider: valid.insurance.provider || 'Not provided', policyNumber: valid.insurance.policyNumber || 'Not provided', coverage: valid.insurance.coverage || 'Not provided', validUntil: valid.insurance.validUntil || 'Not provided' },
      emergencyContact: { name: valid.emergencyContact.name || 'Not provided', relation: valid.emergencyContact.relation || 'Not provided', phone: valid.emergencyContact.phone || 'Not provided' },
      status: 'Active',
      wristbandId: valid.wristbandId || undefined,
      isNew: true,
    }
    await tx.insert(meditracePatients).values({ id, patientNumber, wristbandId: valid.wristbandId || null, payload: patient, createdBy: userId })
    return patient
  })
}

export async function updatePatient(id: string, input: PatientInput): Promise<Patient | undefined> {
  if (seedPatients.some((patient) => patient.id === id)) throw new Error('SEED_PATIENT_READ_ONLY')
  const valid = patientInputSchema.parse(input)
  const existing = await getPatientById(id)
  if (!existing?.isNew) return undefined
  const patient: Patient = {
    ...existing,
    ...valid,
    id: existing.id,
    wristbandId: valid.wristbandId || existing.wristbandId,
    isNew: true,
  }
  const rows = await db.update(meditracePatients).set({ payload: patient, wristbandId: patient.wristbandId ?? null }).where(eq(meditracePatients.id, id)).returning({ id: meditracePatients.id })
  return rows.length ? patient : undefined
}

export async function deletePatient(id: string) {
  if (seedPatients.some((patient) => patient.id === id)) throw new Error('SEED_PATIENT_READ_ONLY')
  const rows = await db.delete(meditracePatients).where(eq(meditracePatients.id, id)).returning({ id: meditracePatients.id })
  return rows.length > 0
}
