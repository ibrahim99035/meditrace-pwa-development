import { desc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { meditraceAuditLog } from '@/lib/db/schema'

export type AuditEvent = {
  userId?: string | null
  action: 'view' | 'create' | 'update' | 'delete' | 'verify' | 'user.create' | 'user.update' | 'user.delete' | 'auth.signin' | 'seed'
  entity: string
  entityId?: string | null
  ip?: string | null
}

export async function writeAudit(event: AuditEvent): Promise<void> {
  try {
    await db.insert(meditraceAuditLog).values({
      id: crypto.randomUUID(),
      userId: event.userId ?? null,
      action: event.action,
      entity: event.entity,
      entityId: event.entityId ?? null,
      ip: event.ip ?? null,
    })
  } catch (error) {
    // Auditing must never take down a clinical workflow; surface it in logs.
    console.error('audit write failed', error)
  }
}

export async function getRecentAudit(limit = 100) {
  return db.select().from(meditraceAuditLog).orderBy(desc(meditraceAuditLog.createdAt)).limit(Math.min(500, Math.max(1, limit)))
}
