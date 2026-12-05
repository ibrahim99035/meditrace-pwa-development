'use client'

import { useMemo, useState } from 'react'
import { ArrowLeft, Search, ShieldCheck } from 'lucide-react'
import { offlinePatients } from '@/lib/data/patients'
import { formatDate } from '@/lib/format'

export default function OfflinePage() {
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(offlinePatients[0]?.id ?? '')
  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase()
    return offlinePatients.filter(
      (patient) =>
        !value ||
        `${patient.fullName} ${patient.id} ${patient.wristbandId ?? ''} ${patient.chronicConditions.join(' ')}`.toLowerCase().includes(value),
    )
  }, [query])
  const selected = offlinePatients.find((patient) => patient.id === selectedId)

  return (
    <main className="offline-workspace">
      <div className="offline-workspace-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> OFFLINE MODE</div>
          <h1>Seed patient records</h1>
          <p>Showing the fictional records bundled with this app. Database-only patients and edits need a connection.</p>
        </div>
        <span className="offline-safe"><ShieldCheck size={15} /> Offline snapshot</span>
      </div>
      <label className="patient-search">
        <Search size={16} />
        <input aria-label="Search offline seed patients" placeholder="Search names, IDs, or conditions" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <div className="offline-record-layout">
        <section className="panel offline-record-list" aria-label="Offline seed patients">
          {filtered.map((patient) => (
            <button
              key={patient.id}
              className={`offline-record-option ${selectedId === patient.id ? 'selected' : ''}`}
              onClick={() => setSelectedId(patient.id)}
            >
              <strong>{patient.fullName}</strong>
              <span>{patient.id} · {patient.status}</span>
            </button>
          ))}
          {filtered.length === 0 && <p className="muted-copy">No seed records match this search.</p>}
        </section>
        {selected && (
          <article className="panel offline-record-detail">
            <button className="back-link" onClick={() => setSelectedId('')}>
              <ArrowLeft size={14} /> Select another record
            </button>
            <div className="eyebrow"><span className="eyebrow-line" /> FICTIONAL SEED RECORD</div>
            <h2>{selected.fullName}</h2>
            <p>{selected.id} · {selected.age} years · {selected.sex}</p>
            <div className="profile-facts">
              <div><span>Blood type</span><strong>{selected.bloodType}</strong></div>
              <div><span>City</span><strong>{selected.address?.city ?? ''}</strong></div>
              <div><span>Status</span><strong>{selected.status}</strong></div>
              <div><span>Registered</span><strong>{formatDate(selected.registeredOn)}</strong></div>
              <div><span>Updated</span><strong>{formatDate(selected.updatedAt)}</strong></div>
            </div>
            <h3>Conditions</h3>
            <p>{selected.chronicConditions.join(', ') || 'No known chronic conditions'}</p>
            <h3>Allergies</h3>
            <p>
              {selected.allergies.length
                ? selected.allergies.map((item) => `${item.substance}${item.drugClass ? ` (${item.drugClass})` : ''}`).join(', ')
                : selected.allergiesDocumented === false
                  ? 'Allergy status not documented'
                  : 'No known allergies'}
            </p>
          </article>
        )}
      </div>
      <p className="offline-data-note">Fictional data only. New patient creation is unavailable offline. Reconnect to verify your session.</p>
    </main>
  )
}
