import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { getAllPatients } from '@/lib/patients'
import { requirePageSession } from '@/lib/server-auth'
import { PasswordDirectory, type ScanPasswordRow } from '@/components/password-directory'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function ScanPasswordsPage() {
  await requirePageSession()
  const patients = await getAllPatients()
  const rows: ScanPasswordRow[] = patients.map((patient) => ({
    id: patient.id,
    fullName: patient.fullName,
    wristbandId: patient.wristbandId,
    scanPassword: patient.scanPassword,
    status: patient.status,
    isNew: patient.isNew,
    updatedAt: patient.updatedAt,
  }))

  return (
    <div className="password-page">
      <Link className="back-link" href="/patients">
        <ArrowLeft size={15} /> Back to patients
      </Link>
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> STAFF REFERENCE</div>
          <h1>Scan passwords</h1>
          <p>Unique per-patient 6-digit PINs required by Scan QR and Verify administration.</p>
        </div>
      </div>
      <PasswordDirectory patients={rows} />
    </div>
  )
}
