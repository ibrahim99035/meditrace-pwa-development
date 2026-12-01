'use client'

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { verifyMessages, type VerifyLocale, type VerifyMessageKey } from '@/lib/i18n/verify-messages'

type LocaleContextValue = {
  locale: VerifyLocale
  dir: 'ltr' | 'rtl'
  setLocale: (locale: VerifyLocale) => void
  toggle: () => void
  t: (key: VerifyMessageKey) => string
}

const LocaleContext = createContext<LocaleContextValue | null>(null)

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<VerifyLocale>('en')

  useEffect(() => {
    const saved = localStorage.getItem('meditrace-verify-locale')
    if (saved === 'ar' || saved === 'en') setLocaleState(saved)
  }, [])

  useEffect(() => {
    const dir = locale === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.lang = locale
    document.documentElement.dir = dir
    localStorage.setItem('meditrace-verify-locale', locale)
    return () => {
      document.documentElement.lang = 'en'
      document.documentElement.dir = 'ltr'
    }
  }, [locale])

  const value = useMemo<LocaleContextValue>(() => ({
    locale,
    dir: locale === 'ar' ? 'rtl' : 'ltr',
    setLocale: setLocaleState,
    toggle: () => setLocaleState((current) => (current === 'en' ? 'ar' : 'en')),
    t: (key) => verifyMessages[locale][key] ?? verifyMessages.en[key],
  }), [locale])

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  const context = useContext(LocaleContext)
  if (!context) throw new Error('useLocale must be used inside LocaleProvider.')
  return context
}
