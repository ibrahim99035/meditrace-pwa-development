'use client'

import { ArrowUpRight, CalendarDays } from 'lucide-react'
import type { Patient } from '@/lib/data/types'
import { formatDate } from '@/lib/format'

type VisitsPanelProps = { patient: Patient }

export function VisitsPanel({ patient }: VisitsPanelProps) {
  return (
    <section className="panel aside-card" aria-labelledby="visits-title">
      <div className="aside-heading">
        <span className="section-icon"><CalendarDays size={16} /></span>
        <div>
          <h2 id="visits-title">Recent visits</h2>
          <p>Patient care timeline</p>
        </div>
      </div>
      <div className="timeline">
        {patient.recentVisits.length ? (
          patient.recentVisits.slice(0, 4).map((v, i) => (
            <div className="timeline-item" key={`${v.date}-${i}`}>
              <span className="timeline-dot" />
              <time>{formatDate(v.date)}</time>
              <strong>{v.department}</strong>
              <span>{v.doctor}</span>
              <small>{v.notes}</small>
            </div>
          ))
        ) : (
          <p className="muted-copy">No visits recorded yet.</p>
        )}
      </div>
      <button className="timeline-more">View visit history <ArrowUpRight size={14} /></button>
    </section>
  )
}
