'use client'

import { useEffect } from 'react'
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react'
import { useLocale } from '@/components/locale-provider'

type AlertScreenProps = {
  status: 'ok' | 'warning' | 'blocked'
  alerts: string[]
  summary: string
  requiresOverrideReason: boolean
  overrideReason: string
  setOverrideReason: (reason: string) => void
  canProceed: boolean
  onProceed: () => void
  onRescan: () => void
}

export function AlertScreen({ status, alerts, summary, requiresOverrideReason, overrideReason, setOverrideReason, canProceed, onProceed, onRescan }: AlertScreenProps) {
  const { t, dir } = useLocale()
  const blocked = status === 'blocked'
  const warning = status === 'warning'

  useEffect(() => {
    if (blocked || warning) {
      void navigator.vibrate?.([200, 100, 200])
    }
  }, [blocked, warning])

  const icon = blocked ? <XCircle size={34} className="alert-icon danger" /> : warning ? <AlertTriangle size={34} className="alert-icon warn" /> : <CheckCircle size={34} className="alert-icon ok" />
  const title = blocked ? t('blockedTitle') : warning ? t('warningTitle') : t('okTitle')

  return (
    <section className="alert-screen" dir={dir === 'rtl' ? 'rtl' : 'ltr'}>
      <div className="alert-card">
        <div className="alert-header">
          {icon}
          <div>
            <h2>{title}</h2>
            <p>{summary}</p>
          </div>
        </div>

        {alerts.length > 0 && (
          <div className="alert-list">
            <h3>Details</h3>
            <ul>
              {alerts.map((alert) => (
                <li key={alert}>{alert.replace(/_/g, ' ')}</li>
              ))}
            </ul>
          </div>
        )}

        {(warning || blocked) && (
          <div className="override-field">
            <label>{t('override')}</label>
            <textarea
              value={overrideReason}
              onChange={(event) => setOverrideReason(event.target.value)}
              placeholder={t('overridePlaceholder')}
              disabled={blocked}
            />
            {requiresOverrideReason && !overrideReason.trim() && <p className="override-error">{t('overrideRequired')}</p>}
            {blocked && <p className="override-error">{t('alertGeneric')}</p>}
          </div>
        )}

        <div className="alert-actions">
          <button className="button button-quiet" onClick={onRescan}>
            {t('rescan')}
          </button>
          {blocked && (
            <button className="button button-quiet" disabled>
              Cannot administer — blocked
            </button>
          )}
          {!blocked && (
            <button className="button button-primary" onClick={onProceed} disabled={warning && requiresOverrideReason && !overrideReason.trim() && !canProceed}>
              Continue to six rights
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

export function OkBanner({ summary }: { summary: string }) {
  const { t } = useLocale()
  return (
    <div className="ok-banner" role="status" aria-live="assertive">
      <CheckCircle size={18} />
      <span>{summary}</span>
    </div>
  )
}
