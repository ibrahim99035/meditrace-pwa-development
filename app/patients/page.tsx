import PatientDirectory from '@/components/patient-directory'
import { getPatientSummaries } from '@/lib/patients'
import { requirePageSession } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function PatientsPage() {
  await requirePageSession()
  return <PatientDirectory patients={await getPatientSummaries()} />
}
