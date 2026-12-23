'use client'

import { useLocale } from '@/components/locale-provider'
import { DangerousText } from '@/components/allergy-danger'
import type { DemoScenario } from '@/lib/data/types'

type DemoScenariosProps = {
  scenarios: DemoScenario[]
  onRun: (scenario: DemoScenario) => void
}

export function DemoScenarios({ scenarios, onRun }: DemoScenariosProps) {
  const { t, dir } = useLocale()

  return (
    <section className="demo-scenarios" dir={dir === 'rtl' ? 'rtl' : 'ltr'}>
      <h2>{t('demoTitle')}</h2>
      <p>{t('demoHint')}</p>

      <div className="scenario-list">
        {scenarios.map((scenario) => (
          <article key={scenario.id} className="scenario-card">
            <div className="scenario-info">
              <h3><DangerousText text={scenario.label} /></h3>
              <p><DangerousText text={scenario.description} /></p>
              <div className="scenario-meta">
                <span>Wristband: {scenario.wristbandId}</span>
                <span>Order: {scenario.orderId}</span>
                <span className={`expected ${scenario.expected}`}>Expected: {scenario.expected}</span>
              </div>
            </div>
            <button className="button button-primary" onClick={() => onRun(scenario)}>
              Run scenario
            </button>
          </article>
        ))}
      </div>
    </section>
  )
}
