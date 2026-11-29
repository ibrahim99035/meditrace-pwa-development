import { ScanInterface } from '@/components/scan-interface'
import { getPatients } from '@/lib/patients'
import { requirePageSession } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function ScanPage() {
  await requirePageSession()
  return <ScanInterface patients={await getPatients()} />
}
