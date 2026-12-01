'use client'

import { useEffect } from 'react'

/**
 * The single place the service worker is registered.
 * Import SwRegistrar once in app/layout.tsx and remove any other
 * navigator.serviceWorker.register call sites.
 */
export function SwRegistrar() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
    // Serwist generates public/sw.ts at build time; in development the
    // hand-written worker is disabled to avoid stale caches.
    const register = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js', { scope: '/' })
      } catch {
        // Service worker registration must never break the UI.
      }
    }
    void register()
  }, [])
  return null
}
