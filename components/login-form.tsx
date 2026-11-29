'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Activity } from 'lucide-react'
import { authClient } from '@/lib/auth-client'

export function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    const result = await authClient.signIn.email({ email, password })
    setBusy(false)
    if (result.error) {
      setError('Sign-in failed. Check your email and password, then try again.')
      return
    }
    const target = params.get('callbackUrl')
    router.replace(target?.startsWith('/') && !target.startsWith('//') ? target : '/')
    router.refresh()
  }

  return <main className="auth-page"><section className="auth-card"><LinkBrand/><h1>Welcome back</h1><p>Sign in to access your care team workspace.</p><form className="auth-form" onSubmit={submit}>
    <label>Email address<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)}/></label>
    <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)}/></label>
    {error && <p className="auth-error" role="alert">{error}</p>}
    <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
  </form>
  {process.env.NODE_ENV !== 'production' && <aside className="demo-credentials"><strong>Development demo accounts</strong><span>Admin: admin@meditrace.test / MediTraceDemo2026!</span><span>Nurse: nurse@meditrace.test / MediTraceDemo2026!</span><small>Run the seed-users script once to create them.</small></aside>}
  <p className="form-notice">Demo only: do not enter real patient data.</p></section></main>
}

function LinkBrand() {
  return <div className="brand"><span className="brand-mark"><Activity size={19}/></span><span>Medi<span>Trace</span></span></div>
}
