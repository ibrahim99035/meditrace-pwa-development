import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'

export async function getSession() {
  return auth.api.getSession({ headers: await headers() })
}

export async function requirePageSession() {
  const session = await getSession()
  if (!session) redirect('/login')
  return session
}

export async function requirePageRole(roles: Array<'admin' | 'nurse'>) {
  const current = await getSession()
  if (!current) redirect('/login')
  const role = (current.user as typeof current.user & { role?: string }).role
  if (!role || !roles.includes(role as 'admin' | 'nurse')) redirect('/')
  return current
}

export async function requireApiSession() {
  const current = await auth.api.getSession({ headers: await headers() })
  if (!current) throw new Error('UNAUTHORIZED')
  return current
}

export async function requireApiRole(roles: Array<'admin' | 'nurse'>) {
  const current = await requireApiSession()
  const role = (current.user as typeof current.user & { role?: string }).role
  if (!role || !roles.includes(role as 'admin' | 'nurse')) throw new Error('FORBIDDEN')
  return { ...current, role: role as 'admin' | 'nurse' }
}
