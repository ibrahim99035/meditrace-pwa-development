import Link from 'next/link'
import { requirePageRole } from '@/lib/server-auth'
import { getRecentAudit } from '@/lib/audit'
import { ArrowLeft, Clock, ShieldCheck } from 'lucide-react'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function AuditPage() {
  await requirePageRole(['admin'])
  const rows = await getRecentAudit(200)
  return (
    <div className="patients-page">
      <Link className="back-link" href="/admin/users"><ArrowLeft size={15} /> Back to users</Link>
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> AUDIT LOG</div>
          <h1>Audit log</h1>
          <p>Patient view, create, update, delete, verification, and user changes are recorded here.</p>
        </div>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Recent events</h2>
            <p>Last {rows.length} audit entries (most recent first).</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="patient-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Entity ID</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{new Date(row.createdAt).toLocaleString()}</td>
                    <td>{row.userId ?? 'system'}</td>
                    <td><span className={`status-pill ${row.action}`}>{row.action}</span></td>
                    <td>{row.entity}</td>
                    <td>{row.entityId ?? '—'}</td>
                    <td>{row.ip ?? '—'}</td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="muted-copy">No audit events recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
