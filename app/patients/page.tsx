import PatientDirectory from '@/components/patient-directory'
import { getPatients } from '@/lib/patients'
import { requirePageSession } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function PatientsPage() {
  await requirePageSession()
  return <PatientDirectory patients={await getPatients()} />
}
