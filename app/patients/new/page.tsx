import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { PatientForm } from '@/components/patient-form'
import { requirePageRole } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export default async function NewPatientPage() {
  await requirePageRole(['admin', 'nurse'])
  return (
    <div className="patients-page">
      <Link className="back-link" href="/patients"><ArrowLeft size={15} /> Back to patients</Link>
      <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> NEW RECORD</div><h1>Add a patient</h1><p>Create a patient record for your care team.</p></div></div>
      <section className="panel"><PatientForm mode="create"/></section>
    </div>
  )
}
