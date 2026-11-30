import { redirect } from 'next/navigation'
import { getSession } from '@/lib/server-auth'
import { LoginForm } from '@/components/login-form'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  if (await getSession()) redirect('/')
  return <LoginForm />
}
