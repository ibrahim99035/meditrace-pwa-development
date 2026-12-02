'use client'

import { useLocale } from '@/components/locale-provider'
import type { VerifyMessageKey } from '@/lib/i18n/verify-messages'

type RightsItem = {
  key: VerifyMessageKey
  label: string
}

const RIGHTS: RightsItem[] = [
  { key: 'rightPatient', label: 'Right patient' },
  { key: 'rightDrug', label: 'Right drug' },
  { key: 'rightDose', label: 'Right dose' },
  { key: 'rightRoute', label: 'Right route' },
  { key: 'rightTime', label: 'Right time' },
  { key: 'rightDocumentation', label: 'Right documentation' },
]

type RightsChecklistProps = {
  rights: Record<string, boolean>
  onToggle: (key: string) => void
}

export function RightsChecklist({ rights, onToggle }: RightsChecklistProps) {
  const { t, dir } = useLocale()
  const allComplete = RIGHTS.every((item) => rights[item.key] === true)

  return (
    <section className="rights-checklist" dir={dir === 'rtl' ? 'rtl' : 'ltr'}>
      <h2>{t('rightsTitle')}</h2>
      <p>{t('rightsHint')}</p>

      <div className="rights-grid">
        {RIGHTS.map((item) => (
          <label key={item.key} className={`rights-item ${rights[item.key] ? 'checked' : ''}`}>
            <input
              type="checkbox"
              checked={rights[item.key] === true}
              onChange={() => onToggle(item.key)}
              readOnly
              aria-label={t(item.key)}
            />
            <span>{t(item.key)}</span>
          </label>
        ))}
      </div>

      <div className="rights-footer">
        <span>{allComplete ? 'All six rights confirmed' : `${Object.values(rights).filter(Boolean).length} of 6 confirmed`}</span>
      </div>
    </section>
  )
}
