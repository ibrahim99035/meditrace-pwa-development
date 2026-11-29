'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { authClient } from '@/lib/auth-client'

type ManagedUser = { id: string; name: string; email: string; role: 'admin' | 'nurse'; createdAt: string }
const fetchUsers = async (url: string): Promise<ManagedUser[]> => {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('Users could not be loaded.')
  return response.json()
}

export function UserManager() {
  const { data: users = [], error, mutate } = useSWR<ManagedUser[]>('/api/admin/users', fetchUsers)
  const { data: session } = authClient.useSession()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'admin' | 'nurse'>('nurse')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const createUser = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password, role }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'The user could not be created.')
      setName(''); setEmail(''); setPassword(''); setRole('nurse')
      await mutate()
      setMessage('User added successfully.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The user could not be created.')
    } finally {
      setBusy(false)
    }
  }

  const updateRole = async (userId: string, nextRole: 'admin' | 'nurse') => {
    setMessage('')
    const response = await fetch(`/api/admin/users/${userId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: nextRole }) })
    if (!response.ok) { setMessage('The role could not be changed.'); return }
    await mutate()
  }

  const deleteUser = async (userId: string) => {
    if (!window.confirm('Delete this user and revoke their sessions?')) return
    const response = await fetch(`/api/admin/users/${userId}`, { method: 'DELETE' })
    if (!response.ok) { setMessage('The user could not be deleted.'); return }
    await mutate()
    setMessage('User deleted.')
  }

  return <div className="patients-page"><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>ACCESS CONTROL</div><h1>Manage users</h1><p>Create team accounts and assign admin or nurse access.</p></div></div>
    <section className="panel"><div className="panel-heading"><div><h2>Add a team member</h2><p>Passwords must contain at least 12 characters.</p></div></div><form className="patient-form" onSubmit={createUser}><label>Name<input required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)}/></label><label>Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)}/></label><label>Temporary password<input required type="password" minLength={12} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)}/></label><label>Role<select value={role} onChange={(event) => setRole(event.target.value as 'admin' | 'nurse')}><option value="nurse">Nurse</option><option value="admin">Admin</option></select></label><div className="form-actions"><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add user'}</button></div></form>{message && <p className="auth-error" role="status">{message}</p>}</section>
    <section className="panel user-list-panel"><div className="panel-heading"><div><h2>Team members</h2><p>{users.length} user accounts</p></div></div>{error && <p className="auth-error" role="alert">{error.message}</p>}<div className="table-scroll"><table className="patient-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th>Actions</th></tr></thead><tbody>{users.map((item) => <tr key={item.id}><td>{item.name}{item.id === session?.user.id && <small> (you)</small>}</td><td>{item.email}</td><td><select aria-label={`Role for ${item.name}`} value={item.role} disabled={item.id === session?.user.id} onChange={(event) => updateRole(item.id, event.target.value as 'admin' | 'nurse')}><option value="nurse">Nurse</option><option value="admin">Admin</option></select></td><td>{new Date(item.createdAt).toLocaleDateString()}</td><td><button className="button button-quiet" disabled={item.id === session?.user.id} onClick={() => deleteUser(item.id)}>Delete</button></td></tr>)}</tbody></table></div></section>
  </div>
}
