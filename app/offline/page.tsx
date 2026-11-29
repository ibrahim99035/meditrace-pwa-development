import Link from 'next/link'

export default function OfflinePage() {
  return <main className="auth-page"><section className="auth-card"><div className="eyebrow"><span className="eyebrow-line"/>OFFLINE MODE</div><h1>You&apos;re offline</h1><p>Reconnect to verify your session and load patient records. New patient records require an active connection.</p><Link className="button button-primary" href="/login">Return to sign in</Link></section></main>
}
