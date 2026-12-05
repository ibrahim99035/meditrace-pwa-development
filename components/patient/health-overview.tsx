'use client'

import { Heart } from 'lucide-react'
import type { Patient } from '@/lib/data/types'
import { formatDate } from '@/lib/format'

type HealthOverviewProps = { patient: Patient }

export function HealthOverview({ patient }: HealthOverviewProps) {
  return (
    <section className="panel detail-section" aria-labelledby="health-overview-title">
      <div className="section-title">
        <div>
          <span className="section-icon"><Heart size={17} /></span>
          <div>
            <h2 id="health-overview-title">Health overview</h2>
            <p>Conditions and allergies</p>
          </div>
        </div>
        <span className="subtle-label">{formatDate(patient.updatedAt)}</span>
      </div>
      <div className="health-block">
        <h3>Chronic conditions</h3>
        <div className="chip-list">
          {patient.chronicConditions.length ? (
            patient.chronicConditions.map((c) => <span className="condition-chip" key={c}>{c}</span>)
          ) : (
            <span className="muted-copy">No known chronic conditions</span>
          )}
        </div>
      </div>
      <div className="health-block">
        <h3>Allergies</h3>
        <div className="chip-list">
          {patient.allergies.length ? (
            patient.allergies.map((allergy) => (
              <span className="allergy-chip" key={allergy.substance}>
                {allergy.substance}{allergy.drugClass && <span> · {allergy.drugClass}</span>}
              </span>
            ))
          ) : patient.allergiesDocumented === false ? (
            <span className="muted-copy">Allergy status not documented</span>
          ) : (
            <span className="muted-copy">No known allergies</span>
          )}
        </div>
      </div>
    </section>
  )
}
