'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { Search, X, ArrowRight } from 'lucide-react'
import { useLocale } from '@/components/locale-provider'

type CommandResult = {
  id: string
  fullName: string
  subtitle: string
  href: string
}

type CommandPaletteProps = {
  open: boolean
  onClose: () => void
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<CommandResult[]>([])
  const [highlighted, setHighlighted] = useState(0)
  const { t } = useLocale()

  const search = useCallback(async (q: string) => {
    if (!q.trim()) { setResults([]); return }
    try {
      const response = await fetch(`/api/patients/search?q=${encodeURIComponent(q)}&pageSize=8`, { credentials: 'same-origin', cache: 'no-store' })
      if (!response.ok) return
      const data = await response.json()
      const items = (data.items ?? []).map((item: { id: string; fullName: string; status: string; wristbandId?: string }) => ({
        id: item.id,
        fullName: item.fullName,
        subtitle: `${item.id}${item.wristbandId ? ` · ${item.wristbandId}` : ''} · ${item.status}`,
        href: `/patients/${item.id}`,
      }))
      setResults(items)
      setHighlighted(0)
    } catch {
      setResults([])
    }
  }, [])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (open) onClose()
        else {
          setResults([])
          setQuery('')
          setHighlighted(0)
          inputRef.current?.focus()
        }
      }
      if (open && inputRef.current && document.activeElement === document.body) {
        inputRef.current.focus()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const handleSelect = (href: string) => {
    window.location.href = href
    onClose()
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex flex-col" role="dialog" aria-modal="true" aria-label="Search patients">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md mx-auto mt-40 bg-surface border border-line rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-line bg-surface/95 backdrop-blur">
          <div className="flex items-center gap-3">
            <Search size={18} className="text-muted" />
            <input
              ref={inputRef}
              autoFocus
              value={query}
              onChange={(event) => { setQuery(event.target.value); search(event.target.value) }}
              placeholder="Search patients…"
              className="w-full bg-transparent border-none outline-none text-ink text-sm"
              aria-label="Search patients"
            />
            <button onClick={onClose} className="text-muted hover:text-ink">
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto max-h-96">
          {results.length === 0 ? (
            <div className="p-4 text-sm text-muted">No matching patients</div>
          ) : (
            results.map((result, index) => (
              <button
                key={result.id}
                onClick={() => handleSelect(result.href)}
                className={`flex items-center gap-3 px-4 py-3 text-sm border-b border-line/50 hover:bg-surface-soft transition-colors ${highlighted === index ? 'bg-teal-500/10' : ''}`}
              >
                <div className="flex-1">
                  <div className="text-ink font-medium">{result.fullName}</div>
                  <div className="text-xs text-muted">{result.subtitle}</div>
                </div>
                <ArrowRight size={14} className="text-muted" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
