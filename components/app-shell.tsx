'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Activity, Bell, ChevronDown, Command, LayoutDashboard, LogOut, Moon, Shield, Search, Sun, UsersRound, QrCode, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { authClient, signOut } from '@/lib/auth-client'
import { usePatients } from '@/lib/use-patients'
import { OfflinePatients } from '@/components/offline-patients'

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }> }

const nav = [{ href: '/', label: 'Overview', icon: LayoutDashboard }, { href: '/patients', label: 'Patients', icon: UsersRound }, { href: '/scan', label: 'Scan QR', icon: QrCode }]
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session } = authClient.useSession()
  const { patients } = usePatients()
  const [lastValidatedSession, setLastValidatedSession] = useState(session ?? null)
  const [networkOnline, setNetworkOnline] = useState(true)
  const [dark, setDark] = useState(false)
  const [install, setInstall] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  useEffect(() => {
    const saved = localStorage.getItem('meditrace-theme')
    const value = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
    setDark(value); document.documentElement.classList.toggle('dark', value)
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
    const prompt = (event: Event) => { event.preventDefault(); setInstallPrompt(event as BeforeInstallPromptEvent); setInstall(true) }
    const searchShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        const input = document.querySelector<HTMLInputElement>('input[aria-label="Search patients"]')
        if (input) input.focus()
        else window.location.assign('/patients?focus=search')
      }
    }
    window.addEventListener('beforeinstallprompt', prompt)
    window.addEventListener('keydown', searchShortcut)
    return () => {
      window.removeEventListener('beforeinstallprompt', prompt)
      window.removeEventListener('keydown', searchShortcut)
    }
  }, [])
  useEffect(() => {
    if (session?.session) setLastValidatedSession(session)
  }, [session])
  useEffect(() => {
    const updateOnline = () => setNetworkOnline(navigator.onLine)
    updateOnline()
    window.addEventListener('online', updateOnline)
    window.addEventListener('offline', updateOnline)
    return () => { window.removeEventListener('online', updateOnline); window.removeEventListener('offline', updateOnline) }
  }, [])
  const toggleTheme = () => { const next = !dark; setDark(next); document.documentElement.classList.toggle('dark', next); localStorage.setItem('meditrace-theme', next ? 'dark' : 'light') }
  const leaveSession = async () => {
    await signOut()
    setLastValidatedSession(null)
    navigator.serviceWorker?.controller?.postMessage({ type: 'CLEAR_PRIVATE_CACHE' })
    router.replace('/login')
    router.refresh()
  }
  const offlineSessionActive = Boolean(lastValidatedSession?.session?.expiresAt && new Date(lastValidatedSession.session.expiresAt).getTime() > Date.now())
  if (!networkOnline && offlineSessionActive) return <OfflinePatients />
  if (pathname === '/login' || pathname === '/offline') return <>{children}</>
  const userRole = (session?.user as { role?: string } | undefined)?.role
  const visibleNav = userRole === 'admin' ? [...nav, { href: '/admin/users', label: 'Users', icon: Shield }] : nav
  const displayName = session?.user?.name ?? 'Care team member'
  const initials = displayName.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
  return <div className="app-frame">
    <aside className="sidebar">
      <Link className="brand" href="/"><span className="brand-mark"><Activity size={19} strokeWidth={2.7}/></span><span>Medi<span>Trace</span></span></Link>
      <div className="workspace-label">WORKSPACE</div>
      <div className="workspace-switch"><span className="workspace-icon">C</span><span><strong>Care team</strong><small>Demo workspace</small></span><ChevronDown size={15}/></div>
      <div className="nav-label">MENU</div>
      <nav className="side-nav" aria-label="Main navigation">{visibleNav.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={`nav-item ${pathname === href || (href !== '/' && pathname.startsWith(href)) ? 'active' : ''}`}><Icon size={18}/><span>{label}</span>{label === 'Patients' && <span className="nav-count">{patients.length}</span>}</Link>)}</nav>
      <div className="side-spacer"/><div className="sidebar-card"><span className="sidebar-card-icon"><QrCode size={17}/></span><strong>Quick access</strong><p>Find a patient record in seconds.</p><Link href="/patients">Browse patients <span>→</span></Link></div>
      <div className="profile-mini"><div className="profile-avatar">{initials}</div><span><strong>{displayName}</strong><small>{(session?.user as { role?: string } | undefined)?.role ?? 'Care team'}</small></span><button aria-label="Sign out" onClick={leaveSession}><LogOut size={15}/></button></div>
    </aside>
    <div className="main-column">
      <header className="topbar"><div className="crumb"><span>Workspace</span><b>/</b><strong>{pathname === '/' ? 'Overview' : pathname.startsWith('/patients') ? 'Patients' : pathname.slice(1).replace('-', ' ')}</strong></div><div className="top-actions"><button className="search-shortcut" onClick={() => window.location.href='/patients?focus=search'} aria-label="Search patients"><Search size={16}/><span>Search anything...</span><kbd><Command size={11}/> K</kbd></button><button className="icon-button notification" aria-label="Notifications"><Bell size={18}/><i/></button><button className="icon-button" onClick={toggleTheme} aria-label="Toggle color theme">{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>{install && <button className="install-button" onClick={async () => { await installPrompt?.prompt(); setInstall(false); setInstallPrompt(null) }}><Smartphone size={15}/> Install</button>}</div></header>
      <div className="demo-banner"><span className="demo-dot"/>Seed data is fictional. Demo only: do not enter real patient data.</div>
      <main className="content-area">{children}</main>
    </div>
    <nav className="mobile-nav" aria-label="Mobile navigation">{visibleNav.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={pathname === href || (href !== '/' && pathname.startsWith(href)) ? 'active' : ''}><Icon size={20}/><span>{label}</span></Link>)}</nav>
  </div>
}
