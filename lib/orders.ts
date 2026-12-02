import { and, asc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { meditraceOrders, meditracePatients } from '@/lib/db/schema'
import { seedOrders } from '@/lib/data/patients'
import type { Medication, MedicationOrder, OrderStatus } from '@/lib/data/types'
import { resolveDrug } from '@/lib/drug-classes'

type OrderRow = typeof meditraceOrders.$inferSelect

function asOrder(row: OrderRow): MedicationOrder {
  return {
    id: row.id,
    patientId: row.patientId,
    drugName: row.drugName,
    genericName: row.genericName,
    drugClass: row.drugClass,
    dose: row.dose,
    route: row.route,
    frequency: row.frequency,
    scheduledTime: row.scheduledTime.toISOString(),
    prescriber: row.prescriber,
    status: row.status as OrderStatus,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
  }
}

export function medicationToOrder(patientId: string, medication: Medication, userId: string): MedicationOrder {
  const drug = resolveDrug(medication.name)
  return {
    id: crypto.randomUUID(),
    patientId,
    drugName: medication.name,
    genericName: drug?.normalized ?? medication.name,
    drugClass: drug?.drugClass ?? 'Unspecified',
    dose: medication.dose,
    route: medication.route || 'PO',
    frequency: medication.frequency,
    scheduledTime: new Date().toISOString(),
    prescriber: 'Care team',
    status: 'pending',
    createdBy: userId,
    createdAt: new Date().toISOString(),
  }
}

export async function getOrdersForPatient(patientId: string): Promise<MedicationOrder[]> {
  const seeded = seedOrders.filter((order) => order.patientId === patientId)
  try {
    const rows = await db.select().from(meditraceOrders).where(eq(meditraceOrders.patientId, patientId)).orderBy(asc(meditraceOrders.scheduledTime))
    return [...seeded, ...rows.map(asOrder)].sort((left, right) => left.scheduledTime.localeCompare(right.scheduledTime))
  } catch (error) {
    // The seed snapshot is authoritative for demo records. If the database is
    // unavailable or not migrated yet, keep the record usable instead of 500ing.
    console.error('[orders] database query failed; serving seeded orders only', error)
    return seeded.sort((left, right) => left.scheduledTime.localeCompare(right.scheduledTime))
  }
}

export async function getOrderById(id: string): Promise<MedicationOrder | undefined> {
  const seeded = seedOrders.find((order) => order.id === id)
  if (seeded) return seeded
  const [row] = await db.select().from(meditraceOrders).where(eq(meditraceOrders.id, id)).limit(1)
  return row ? asOrder(row) : undefined
}

export async function getPendingOrdersForShift(): Promise<MedicationOrder[]> {
  const rows = await db
    .select()
    .from(meditraceOrders)
    .where(and(eq(meditraceOrders.status, 'pending')))
    .orderBy(asc(meditraceOrders.scheduledTime))
  return [...seedOrders.filter((order) => order.status === 'pending'), ...rows.map(asOrder)].sort((left, right) => left.scheduledTime.localeCompare(right.scheduledTime))
}

export async function createOrder(input: {
  patientId: string
  drugName: string
  dose: string
  route?: string
  frequency: string
  scheduledTime?: string
  prescriber?: string
}, userId: string): Promise<MedicationOrder> {
  const [patient] = await db.select({ id: meditracePatients.id }).from(meditracePatients).where(eq(meditracePatients.id, input.patientId)).limit(1)
  if (!patient) throw new Error('SEED_PATIENT_READ_ONLY')

  const drug = resolveDrug(input.drugName)
  const order: MedicationOrder = {
    id: crypto.randomUUID(),
    patientId: input.patientId,
    drugName: input.drugName.trim(),
    genericName: drug?.normalized ?? input.drugName.trim(),
    drugClass: drug?.drugClass ?? 'Unspecified',
    dose: input.dose.trim(),
    route: input.route?.trim() || 'PO',
    frequency: input.frequency.trim(),
    scheduledTime: input.scheduledTime ? new Date(input.scheduledTime).toISOString() : new Date().toISOString(),
    prescriber: input.prescriber?.trim() || 'Care team',
    status: 'pending',
    createdBy: userId,
    createdAt: new Date().toISOString(),
  }

  await db.insert(meditraceOrders).values({
    id: order.id,
    patientId: order.patientId,
    drugName: order.drugName,
    genericName: order.genericName,
    drugClass: order.drugClass,
    dose: order.dose,
    route: order.route,
    frequency: order.frequency,
    scheduledTime: new Date(order.scheduledTime),
    prescriber: order.prescriber,
    status: order.status,
    createdBy: order.createdBy,
  })
  return order
}

export async function insertPatientOrders(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], patientId: string, medications: Medication[], userId: string) {
  if (!medications.length) return
  const orders = medications.map((medication) => medicationToOrder(patientId, medication, userId))
  await tx.insert(meditraceOrders).values(orders.map((order) => ({
    id: order.id,
    patientId: order.patientId,
    drugName: order.drugName,
    genericName: order.genericName,
    drugClass: order.drugClass,
    dose: order.dose,
    route: order.route,
    frequency: order.frequency,
    scheduledTime: new Date(order.scheduledTime),
    prescriber: order.prescriber,
    status: order.status,
    createdBy: order.createdBy,
  })))
}
