import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requirePageSession } from '@/lib/server-auth'
import { VerifyFlow } from '@/components/verify/verify-flow'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function VerifyPage() {
  const session = await requirePageSession()
  return (
    <div className="verify-page">
      <Link className="back-link" href="/patients">
        <span>←</span> Back to patients
      </Link>
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> MEDICATION VERIFICATION</div>
          <h1>Verify administration</h1>
          <p>Scan the wristband, choose the order, complete the six rights. The server re-checks every request.</p>
        </div>
      </div>
      <section className="panel verify-shell">
        <VerifyFlow currentUser={{ id: session.user.id, name: session.user.name, role: (session.user as { role?: string }).role }} />
      </section>
    </div>
  )
}
