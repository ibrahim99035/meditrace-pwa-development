import { UserManager } from '@/components/user-manager'
import { requirePageRole } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function AdminUsersPage() {
  await requirePageRole(['admin'])
  return <UserManager />
}
