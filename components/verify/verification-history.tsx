'use client'

import { useEffect, useState } from 'react'
import { useLocale } from '@/components/locale-provider'

type VerificationRow = {
  id: string
  userId: string
  patientId: string
  scannedWristband: string
  orderId: string
  result: string
  alertCodes: string[]
  overrideReason: string | null
  rights: Record<string, boolean>
  createdAt: string
}

type VerificationHistoryProps = {
  onRunScenario?: (scenarioId: string) => void
}

export function VerificationHistory({ onRunScenario }: VerificationHistoryProps = {}) {
  const { t, dir } = useLocale()
  const [rows, setRows] = useState<VerificationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/verify/history', { credentials: 'same-origin', cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error(t('serverError'))
        return response.json()
      })
      .then((data) => {
        if (!cancelled) setRows(data as VerificationRow[])
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : t('serverError'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [t])

  return (
    <section className="verification-history" dir={dir === 'rtl' ? 'rtl' : 'ltr'}>
      <div className="history-header">
        <h2>{t('historyTitle')}</h2>
        {onRunScenario && <button className="button button-quiet" onClick={() => onRunScenario('correct-match')}>
          Run demo scenario
        </button>}
      </div>

      {loading && <p>Loading history…</p>}
      {error && <p className="scan-error" role="alert">{error}</p>}

      {!loading && !error && rows.length === 0 && <p className="muted-copy">{t('historyEmpty')}</p>}

      {!loading && !error && rows.length > 0 && (
        <div className="history-list">
          {rows.map((row) => (
            <article key={row.id} className="history-row">
              <div className="history-info">
                <div className="history-patient">{row.patientId}</div>
                <div className="history-meta">
                  <span>{row.scannedWristband}</span>
                  <span>·</span>
                  <span>{row.orderId}</span>
                  <span>·</span>
                  <span>{new Date(row.createdAt).toLocaleString()}</span>
                </div>
              </div>
              <div className={`history-result ${row.result}`}>{row.result}</div>
              {row.alertCodes.length && (
                <div className="history-alerts">{row.alertCodes.join(', ')}</div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
