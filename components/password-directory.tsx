'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Check, Copy, KeyRound, LockKeyhole, Search } from 'lucide-react'
import { formatDate } from '@/lib/format'

export type ScanPasswordRow = {
  id: string
  fullName: string
  wristbandId?: string
  scanPassword?: string
  status: string
  isNew?: boolean
  updatedAt: string
}

export function PasswordDirectory({ patients }: { patients: ScanPasswordRow[] }) {
  const [query, setQuery] = useState('')
  const [copiedId, setCopiedId] = useState('')

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase()
    if (!value) return patients
    return patients.filter((patient) =>
      `${patient.fullName} ${patient.id} ${patient.wristbandId ?? ''}`.toLowerCase().includes(value),
    )
  }, [patients, query])

  const copy = async (patient: ScanPasswordRow) => {
    if (!patient.scanPassword) return
    try {
      await navigator.clipboard.writeText(patient.scanPassword)
      setCopiedId(patient.id)
      setTimeout(() => setCopiedId((current) => (current === patient.id ? '' : current)), 1600)
    } catch {
      setCopiedId('')
    }
  }

  return (
    <div className="password-directory">
      <div className="password-directory-info">
        <span className="section-icon violet"><KeyRound size={17} /></span>
        <p>
          Each patient has a unique 6-digit scan password. Staff enter it after a wristband or patient lookup in
          <Link href="/scan"> Scan QR</Link> and <Link href="/verify"> Verify administration</Link>. Passwords are shown on
          each patient record and are never printed on QR labels. Demo data only.
        </p>
      </div>

      <label className="patient-search password-search">
        <Search size={16} />
        <input
          aria-label="Search scan passwords"
          placeholder="Search patient name, PT ID, or wristband"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>

      <div className="patient-results password-table-wrap">
        <div className="results-header">
          <span><strong>{filtered.length}</strong> patient passwords</span>
          <span>Unique 6-digit PINs</span>
        </div>
        <div className="table-scroll">
          <table className="patient-table password-table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Patient ID</th>
                <th>Wristband</th>
                <th>Scan password</th>
                <th>Status</th>
                <th>Record type</th>
                <th>Updated</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((patient) => (
                <tr key={patient.id}>
                  <td><strong>{patient.fullName}</strong></td>
                  <td><span className="patient-id">{patient.id}</span></td>
                  <td><span className="patient-id">{patient.wristbandId ?? '—'}</span></td>
                  <td>
                    <span className="password-table-pin">
                      <LockKeyhole size={13} /> {patient.scanPassword ?? '—'}
                    </span>
                  </td>
                  <td><span className={`status-pill ${patient.status.toLowerCase().replace('-', '')}`}>{patient.status}</span></td>
                  <td>{patient.isNew ? 'Database' : 'Seed'}</td>
                  <td>{formatDate(patient.updatedAt)}</td>
                  <td>
                    <button
                      className="button button-quiet button-small"
                      type="button"
                      onClick={() => copy(patient)}
                      disabled={!patient.scanPassword}
                      aria-label={`Copy scan password for ${patient.fullName}`}
                    >
                      {copiedId === patient.id ? <Check size={14} /> : <Copy size={14} />}
                      {copiedId === patient.id ? 'Copied' : 'Copy'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <p className="muted-copy password-empty">No patients match this search.</p>}
      </div>
    </div>
  )
}
