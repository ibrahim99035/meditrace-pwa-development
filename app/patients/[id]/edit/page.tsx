import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requirePageRole } from '@/lib/server-auth'
import { getPatientDetail, updatePatient } from '@/lib/patients'
import { patientInputSchema, type PatientInput } from '@/lib/patient-schema'
import { PatientForm } from '@/components/patient-form'
import { DeletePatientButton } from '@/components/delete-patient-button'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function EditPatientPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageRole(['admin'])
  const { id } = await params
  const patient = await getPatientDetail(id)
  if (!patient) notFound()
  if (!patient.isNew) {
    // Bundled seed records are read-only in the UI; redirect to the record.
    return <Link href={`/patients/${id}`} replace>{`${id} is a bundled demo record and cannot be edited.`}</Link>
  }

  return (
    <div className="patients-page">
      <Link className="back-link" href={`/patients/${id}`}><ArrowLeft size={15} /> Back to record</Link>
      <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> EDIT RECORD</div><h1>Edit patient</h1><p>Changes are written to the database and audited.</p></div></div>
      <section className="panel">
        <PatientForm mode="edit" patient={patient} onSuccess={() => {}} />
        <DeletePatientButton id={id} />
      </section>
    </div>
  )
}
