import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MediTrace — Patient Care, Clearly',
    short_name: 'MediTrace',
    description: 'A calm, clear view of fictional patient records for care teams.',
    id: '/',
    start_url: '/',
    scope: '/',
    lang: 'en',
    dir: 'auto',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#f7faf9',
    theme_color: '#1a5a50',
    categories: ['medical', 'health', 'productivity'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    screenshots: [],
    shortcuts: [
      { name: 'Patients', url: '/patients', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Scan QR', url: '/scan', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Verify administration', url: '/verify', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
    related_applications: [],
    prefer_related_applications: false,
  }
}
