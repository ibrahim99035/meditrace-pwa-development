import { Serwist, NetworkOnly, type RuntimeCaching, type PrecacheEntry, type SerwistGlobalConfig } from 'serwist'
import { defaultCache } from '@serwist/next/worker'

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined
  }
}

declare const self: ServiceWorkerGlobalScope

const runtimeCaching: RuntimeCaching[] = [
  // Authenticated documents and API: never cache protected responses; fetch from network.
  {
    matcher: ({ request, url: { pathname } }) =>
      request.method === 'GET' &&
      (pathname.startsWith('/api/') ||
        pathname.startsWith('/patients') ||
        pathname === '/' ||
        pathname === '/scan' ||
        pathname === '/print' ||
        pathname === '/verify'),
    handler: new NetworkOnly(),
  },
  ...defaultCache,
]

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching,
  fallbacks: {
    entries: [
      {
        url: '/offline',
        matcher({ request }) {
          return request.destination === 'document'
        },
      },
    ],
  },
})

serwist.addEventListeners()

self.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (event.data?.type === 'CLEAR_PRIVATE_CACHE') {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith('serwist-') || key.startsWith('workbox')).map((key) => caches.delete(key))),
      ),
    )
  }
})
