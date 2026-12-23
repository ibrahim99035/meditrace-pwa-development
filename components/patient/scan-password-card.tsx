'use client'

import { useState } from 'react'
import { Check, Copy, KeyRound, LockKeyhole } from 'lucide-react'
import type { Patient } from '@/lib/data/types'
import { formatDate } from '@/lib/format'

export function ScanPasswordCard({ patient }: { patient: Patient }) {
  const [copied, setCopied] = useState(false)
  const password = patient.scanPassword ?? '—'

  const copy = async () => {
    if (!patient.scanPassword) return
    try {
      await navigator.clipboard.writeText(patient.scanPassword)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="panel aside-card scan-password-card" aria-labelledby="scan-password-title">
      <div className="aside-heading">
        <span className="section-icon violet"><LockKeyhole size={16} /></span>
        <div>
          <h2 id="scan-password-title">Scan password</h2>
          <p>Staff-only code for Scan and Verify</p>
        </div>
      </div>

      <div className="scan-password-value">
        <span className="scan-pin" aria-label={`Scan password ${password}`}>{password}</span>
        {patient.scanPassword && (
          <button className="button button-quiet button-small" type="button" onClick={copy}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copied' : 'Copy PIN'}
          </button>
        )}
      </div>

      <dl className="password-details">
        <div><dt>Password format</dt><dd>6-digit numeric PIN</dd></div>
        <div><dt>Patient ID</dt><dd>{patient.id}</dd></div>
        <div><dt>Wristband ID</dt><dd>{patient.wristbandId ?? 'Not assigned'}</dd></div>
        <div><dt>Record type</dt><dd>{patient.isNew ? 'Database record' : 'Demo seed record'}</dd></div>
        <div><dt>Status</dt><dd>{patient.status}</dd></div>
        <div><dt>Record updated</dt><dd>{formatDate(patient.updatedAt)}</dd></div>
      </dl>

      <p className="password-card-note">
        <KeyRound size={13} /> Required after scanning or looking up this patient in Scan QR and Verify administration. It is not printed on QR labels.
      </p>
    </section>
  )
}
