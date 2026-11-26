import type { Metadata, Viewport } from 'next'
import './globals.css'
import { AppShell } from '@/components/app-shell'

export const metadata: Metadata = {
 title: 'MediTrace — Patient Care, Clearly', description: 'A calm, clear view of fictional patient records for care teams.', applicationName: 'MediTrace', manifest: '/manifest.webmanifest',
 icons: { icon: '/icon.svg', apple: '/icon.svg' },
}
export const viewport: Viewport = { themeColor: '#f7faf9', width: 'device-width', initialScale: 1 }
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
 return <html lang="en"><body><AppShell>{children}</AppShell><script dangerouslySetInnerHTML={{__html:`if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))`}}/></body></html>
}
