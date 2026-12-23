import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Pencil } from 'lucide-react'
import { getPatientDetail } from '@/lib/patients'
import { requirePageSession } from '@/lib/server-auth'
import { DeletePatientButton } from '@/components/delete-patient-button'
import { ProfileHeader } from '@/components/patient/profile-header'
import { HealthOverview } from '@/components/patient/health-overview'
import { ClinicalHistoryPanel } from '@/components/patient/clinical-history-panel'
import { VitalsPanel } from '@/components/patient/vitals-panel'
import { OrdersPanel } from '@/components/patient/orders-panel'
import { LabsPanel } from '@/components/patient/labs-panel'
import { VisitsPanel } from '@/components/patient/visits-panel'
import { InsuranceCard } from '@/components/patient/insurance-card'
import { EmergencyCard } from '@/components/patient/emergency-card'
import { ScanPasswordCard } from '@/components/patient/scan-password-card'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function PatientDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePageSession()
  const role = (session.user as { role?: string }).role
  const { id } = await params
  const p = await getPatientDetail(id)
  if (!p) notFound()
  const canManage = (role === 'admin' || role === 'nurse') && Boolean(p.isNew)

  return (
    <div className="detail-page">
      <Link className="back-link" href="/patients">
        <ArrowLeft size={15} /> Back to patients
      </Link>
      <ProfileHeader patient={p} />
      {canManage && (
        <div className="record-admin-bar">
          <span>Record actions</span>
          <Link className="button button-quiet" href={`/patients/${p.id}/edit`}>
            <Pencil size={14} /> Edit record
          </Link>
          <DeletePatientButton id={p.id} />
        </div>
      )}
      <div className="detail-layout">
        <div className="detail-main-column">
          <HealthOverview patient={p} />
          <ClinicalHistoryPanel patient={p} />
          <VitalsPanel patient={p} />
          <OrdersPanel patient={p} />
          <LabsPanel patient={p} />
        </div>
        <aside className="detail-aside">
          <VisitsPanel patient={p} />
          <ScanPasswordCard patient={p} />
          <InsuranceCard patient={p} />
          <EmergencyCard patient={p} />
        </aside>
      </div>
      <footer className="page-footer">
        <span>© 2026 MediTrace <span>·</span> Patient care, clearly.</span>
        <span>Updated {new Date(p.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
      </footer>
    </div>
  )
}
