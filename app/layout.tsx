import type { Metadata, Viewport } from 'next'
import './globals.css'
import { AppShell } from '@/components/app-shell'
import { LocaleProvider } from '@/components/locale-provider'
import { SwRegistrar } from '@/components/sw-registrar'

export const metadata: Metadata = {
  title: 'MediTrace — Patient Care, Clearly',
  description: 'A calm, clear view of fictional patient records for care teams.',
  applicationName: 'MediTrace',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/icon-192.png',
    other: [{ rel: 'apple-touch-icon', sizes: '180x180', url: '/icons/apple-touch-icon-180.png' }],
  },
  openGraph: {
    siteName: 'MediTrace',
    title: 'MediTrace — Patient Care, Clearly',
    description: 'A calm, clear view of fictional patient records for care teams.',
  },
}
export const viewport: Viewport = {
  themeColor: '#1a5a50',
  width: 'device-width',
  initialScale: 1,
}
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en"><body><LocaleProvider><AppShell>{children}</AppShell></LocaleProvider><SwRegistrar /></body></html>
  )
}
