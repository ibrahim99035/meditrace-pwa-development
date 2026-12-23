'use client'

import { useRef } from 'react'
import { ArrowUpRight, CalendarDays, X } from 'lucide-react'
import type { Patient } from '@/lib/data/types'
import { formatDate } from '@/lib/format'

type VisitsPanelProps = { patient: Patient }

export function VisitsPanel({ patient }: VisitsPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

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
      <button className="timeline-more" type="button" onClick={() => dialogRef.current?.showModal()}>
        View visit history <ArrowUpRight size={14} />
      </button>

      <dialog
        className="detail-dialog"
        ref={dialogRef}
        aria-labelledby="visit-history-dialog-title"
        onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current.close() }}
      >
        <div className="detail-dialog-content">
          <header className="detail-dialog-header">
            <div>
              <p className="eyebrow">VISIT TIMELINE · {patient.id}</p>
              <h2 id="visit-history-dialog-title">Visit history — {patient.fullName}</h2>
            </div>
            <button className="med-review-close" type="button" aria-label="Close visit history" onClick={() => dialogRef.current?.close()}>
              <X size={18} />
            </button>
          </header>
          {patient.recentVisits.length ? (
            <div className="timeline detail-timeline">
              {patient.recentVisits.map((v, i) => (
                <div className="timeline-item" key={`${v.date}-${v.department}-${i}`}>
                  <span className="timeline-dot" />
                  <time>{formatDate(v.date)}</time>
                  <strong>{v.department}</strong>
                  <span>{v.doctor}</span>
                  <small>{v.notes}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted-copy">No visits recorded yet.</p>
          )}
        </div>
      </dialog>
    </section>
  )
}
