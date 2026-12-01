'use client'

import { ChevronRight, ClipboardList } from 'lucide-react'
import type { Patient } from '@/lib/data/types'
import { formatDate } from '@/lib/format'

type LabsPanelProps = { patient: Patient }

export function LabsPanel({ patient }: LabsPanelProps) {
  return (
    <section className="panel detail-section" aria-labelledby="labs-title">
      <div className="section-title">
        <div>
          <span className="section-icon violet"><ClipboardList size={17} /></span>
          <div>
            <h2 id="labs-title">Recent lab results</h2>
            <p>Latest recorded lab values</p>
          </div>
        </div>
        <button className="text-link">All results <ChevronRight size={14} /></button>
      </div>
      <div className="lab-list">
        {patient.labResults.length ? (
          patient.labResults.slice(0, 5).map((l) => (
            <div className="lab-row" key={l.name}>
              <span><strong>{l.name}</strong> <small>{formatDate(l.date)}</small></span>
              <strong>{l.value} <small>{l.unit}</small></strong>
              <span className={`lab-flag ${l.flag}`}>{l.flag}</span>
            </div>
          ))
        ) : (
          <p className="muted-copy">No lab results recorded.</p>
        )}
      </div>
    </section>
  )
}
