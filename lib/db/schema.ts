import { sql } from 'drizzle-orm'
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import type { Patient } from '@/lib/data/types'

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  role: text('role').notNull().default('nurse'),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt', { withTimezone: true }).notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt', { withTimezone: true }).notNull(),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).notNull().defaultNow(),
})

export const meditracePatients = pgTable('meditrace_patients', {
  id: text('id').primaryKey(),
  wristbandId: text('wristband_id'),
  patientNumber: integer('patient_number').notNull().unique(),
  payload: jsonb('payload').$type<Patient>().notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('meditrace_patients_created_at_idx').on(table.createdAt),
  index('meditrace_patients_wristband_idx').on(table.wristbandId),
  uniqueIndex('meditrace_patients_wristband_normalized_key')
    .on(sql`lower(btrim(${table.wristbandId}))`)
    .where(sql`${table.wristbandId} is not null`),
])

export const meditraceOrders = pgTable('meditrace_orders', {
  id: text('id').primaryKey(),
  patientId: text('patient_id').notNull().references(() => meditracePatients.id, { onDelete: 'cascade' }),
  drugName: text('drug_name').notNull(),
  genericName: text('generic_name').notNull().default(''),
  drugClass: text('drug_class').notNull().default('Unspecified'),
  dose: text('dose').notNull(),
  route: text('route').notNull().default('PO'),
  frequency: text('frequency').notNull(),
  scheduledTime: timestamp('scheduled_time', { withTimezone: true }).notNull(),
  prescriber: text('prescriber').notNull().default('Care team'),
  status: text('status').notNull().default('pending'),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('meditrace_orders_patient_idx').on(table.patientId),
  index('meditrace_orders_status_idx').on(table.status),
])

export const meditraceVerifications = pgTable('meditrace_verifications', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  patientId: text('patient_id').notNull(),
  scannedWristband: text('scanned_wristband'),
  orderId: text('order_id').notNull(),
  result: text('result').notNull(),
  alertCodes: jsonb('alert_codes').$type<string[]>().notNull().default([]),
  overrideReason: text('override_reason'),
  rights: jsonb('rights').$type<Record<string, boolean>>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('meditrace_verifications_created_at_idx').on(table.createdAt),
  index('meditrace_verifications_user_idx').on(table.userId),
  index('meditrace_verifications_patient_idx').on(table.patientId),
])

export const meditraceAuditLog = pgTable('meditrace_audit_log', {
  id: text('id').primaryKey(),
  userId: text('user_id'),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: text('entity_id'),
  ip: text('ip'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('meditrace_audit_log_created_at_idx').on(table.createdAt),
  index('meditrace_audit_log_user_idx').on(table.userId),
])

export const meditraceRateLimits = pgTable('meditrace_rate_limits', {
  key: text('key').primaryKey(),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
  hits: integer('hits').notNull().default(0),
})
