'use client'

import { useRef } from 'react'
import { AlertTriangle, ClipboardCheck, X } from 'lucide-react'
import type { PatientAllergy } from '@/lib/data/patients'

type MedicationReviewProps = {
  medications: { name: string; dose: string; frequency: string }[]
  allergies: PatientAllergy[]
  patientId: string
}

function allergyLabel(allergy: PatientAllergy) {
  if (typeof allergy === 'string') return { name: allergy, drugClass: '' }
  return { name: allergy.name, drugClass: allergy.drugClass ?? '' }
}

export function MedicationReview({ medications, allergies, patientId }: MedicationReviewProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const documentedAllergies = allergies.map(allergyLabel)

  return <>
    <button className="button button-quiet med-review-trigger" type="button" onClick={() => dialogRef.current?.showModal()}>
      <ClipboardCheck size={15}/> Review prescriptions
    </button>
    <dialog
      className="med-review-dialog"
      ref={dialogRef}
      aria-labelledby="med-review-title"
      onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current.close() }}
    >
      <div className="med-review-content">
        <header className="med-review-header">
          <div className="med-review-heading">
            <span className="section-icon amber"><ClipboardCheck size={17}/></span>
            <div><p className="eyebrow">REVIEW ONLY · {patientId}</p><h2 id="med-review-title">Medication review</h2></div>
          </div>
          <button className="med-review-close" type="button" aria-label="Close medication review" onClick={() => dialogRef.current?.close()}><X size={18}/></button>
        </header>

        <section className="med-review-section" aria-labelledby="med-review-orders">
          <div className="med-review-section-heading"><h3 id="med-review-orders">Current prescriptions</h3><span>{medications.length} active</span></div>
          {medications.length ? <ul className="med-review-list">{medications.map((medication, index) => <li key={`${medication.name}-${index}`}>
            <span className="med-icon">Rx</span>
            <span><strong>{medication.name}</strong><small>{medication.dose} · {medication.frequency}</small></span>
          </li>)}</ul> : <p className="med-review-empty">No active medication orders are listed in this record.</p>}
        </section>

        <section className="med-review-allergies" aria-labelledby="med-review-allergy-title">
          <div className="med-review-warning-icon"><AlertTriangle size={16}/></div>
          <div><h3 id="med-review-allergy-title">Documented allergies</h3>
            {documentedAllergies.length ? <ul>{documentedAllergies.map((allergy, index) => <li key={`${allergy.name}-${index}`}>{allergy.name}{allergy.drugClass && <span> · {allergy.drugClass}</span>}</li>)}</ul> : <p>No allergy information is documented in this record. Verify it in the chart and with the patient.</p>}
          </div>
        </section>

        <p className="med-review-safety-note">Review aid only—not a medication administration record. Confirm the patient and full current order, including route and timing, in the authorized chart/MAR. Clarify discrepancies before administration.</p>
        <footer className="med-review-footer"><button className="button button-primary" type="button" onClick={() => dialogRef.current?.close()}>Close review</button></footer>
      </div>
    </dialog>
  </>
}
