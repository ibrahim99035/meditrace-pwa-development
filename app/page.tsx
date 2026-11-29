import { Dashboard } from '@/components/dashboard'
import { getPatients } from '@/lib/patients'
import { requirePageSession } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function HomePage() {
  await requirePageSession()
  return <Dashboard patients={await getPatients()} />
}
