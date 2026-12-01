'use client'

import Link from 'next/link'
import { ArrowUpRight, ChevronRight, MapPin, Mail, Phone, QrCode } from 'lucide-react'
import type { Patient } from '@/lib/data/types'
import { formatDate, initials } from '@/lib/format'

type ProfileHeaderProps = { patient: Patient }

export function ProfileHeader({ patient }: ProfileHeaderProps) {
  const patientInitials = initials(patient.fullName)
  return (
    <section className="profile-panel">
      <div className="profile-cover"><span className="cover-orb orb-one" /><span className="cover-orb orb-two" /></div>
      <div className="profile-main">
        <div className="profile-avatar-large">{patientInitials}</div>
        <div className="profile-identity">
          <div className="profile-name-row">
            <h1>{patient.fullName}{patient.isNew && <span className="new-record-badge">New</span>}</h1>
            <span className={`status-pill ${patient.status.toLowerCase().replace('-', '')}`}>{patient.status}</span>
          </div>
          <p>{patient.id} <span>·</span> {patient.age} years old <span>·</span> {patient.sex}</p>
          <div className="profile-contact">
            <span><MapPin size={14} /> {patient.address.city}, {patient.address.country}</span>
            <span><Phone size={14} /> {patient.phone}</span>
            <span><Mail size={14} /> {patient.email}</span>
          </div>
        </div>
        <div className="profile-actions">
          <Link className="button button-primary verify-link" href={`/verify?patient=${patient.id}`}>
            <QrCode size={16} /> Verify administration
          </Link>
          <Link className="button button-primary qr-cta" href={`/patients/${patient.id}/qr`}>
            <QrCode size={16} /> Patient QR code
          </Link>
        </div>
        <div className="profile-facts">
          <div><span>Blood type</span><strong>{patient.bloodType}</strong></div>
          <div><span>Date of birth</span><strong>{new Date(patient.dob + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</strong></div>
          <div><span>Registered</span><strong>{formatDate(patient.registeredOn)}</strong></div>
          <div><span>Primary department</span><strong>{patient.recentVisits[0]?.department ?? 'Not assigned'}</strong></div>
        </div>
      </div>
    </section>
  )
}
