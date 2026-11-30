import { CameraDiagnostics } from '@/components/camera-diagnostics'
import { requirePageSession } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function CameraDiagnosticsPage() {
  await requirePageSession()
  return <CameraDiagnostics />
}
