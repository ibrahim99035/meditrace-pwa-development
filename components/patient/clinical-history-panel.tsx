'use client'

import { useRef } from 'react'
import { FileText, X } from 'lucide-react'
import type { Patient } from '@/lib/data/types'

type ClinicalHistoryPanelProps = { patient: Patient }

function HistorySection({ label, value }: { label: string; value?: string }) {
  return (
    <div className="clinical-history-section">
      <h3>{label}</h3>
      <p>{value?.trim() || 'Not recorded'}</p>
    </div>
  )
}

export function ClinicalHistoryPanel({ patient }: ClinicalHistoryPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const diagnosis = patient.diagnosis?.trim()
  const chiefComplaint = patient.chiefComplaint?.trim()
  const presentHistory = patient.presentHealthHistory?.trim()

  return (
    <section className="panel detail-section" aria-labelledby="clinical-history-title">
      <div className="section-title">
        <div>
          <span className="section-icon blue"><FileText size={17} /></span>
          <div>
            <h2 id="clinical-history-title">Diagnosis &amp; clinical history</h2>
            <p>Final diagnosis, complaint, and present health history</p>
          </div>
        </div>
        <button className="text-link" type="button" onClick={() => dialogRef.current?.showModal()}>
          View all
        </button>
      </div>

      <div className="clinical-summary">
        <div className="clinical-diagnosis">
          <span>Final diagnosis</span>
          <strong>{diagnosis || 'Not recorded'}</strong>
        </div>
        <div className="clinical-history-block">
          <h3>Chief complaint</h3>
          <p>{chiefComplaint || 'Not recorded'}</p>
        </div>
        <div className="clinical-history-block">
          <h3>Present health history</h3>
          <p className="clinical-history-preview">{presentHistory || 'Not recorded'}</p>
        </div>
      </div>

      <dialog
        className="detail-dialog"
        ref={dialogRef}
        aria-labelledby="clinical-history-dialog-title"
        onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current.close() }}
      >
        <div className="detail-dialog-content">
          <header className="detail-dialog-header">
            <div>
              <p className="eyebrow">PATIENT RECORD · {patient.id}</p>
              <h2 id="clinical-history-dialog-title">Clinical history — {patient.fullName}</h2>
            </div>
            <button className="med-review-close" type="button" aria-label="Close clinical history" onClick={() => dialogRef.current?.close()}>
              <X size={18} />
            </button>
          </header>
          <HistorySection label="Final diagnosis" value={patient.diagnosis} />
          <HistorySection label="Chief complaint" value={patient.chiefComplaint} />
          <HistorySection label="Present health history" value={patient.presentHealthHistory} />
          <HistorySection label="Past medical history" value={patient.medicalHistory} />
          <HistorySection label="Surgical history" value={patient.surgicalHistory} />
          <HistorySection label="Family history" value={patient.familyHistory} />
        </div>
      </dialog>
    </section>
  )
}
