'use client'

import { Heart, Phone } from 'lucide-react'
import type { Patient } from '@/lib/data/types'

type EmergencyCardProps = { patient: Patient }

export function EmergencyCard({ patient }: EmergencyCardProps) {
  return (
    <section className="panel aside-card" aria-labelledby="emergency-title">
      <div className="aside-heading">
        <span className="section-icon rose"><Heart size={16} /></span>
        <div>
          <h2 id="emergency-title">Emergency contact</h2>
          <p>Primary contact on file</p>
        </div>
      </div>
      <div className="emergency-card">
        <span className="contact-avatar">{patient.emergencyContact.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}</span>
        <div>
          <strong>{patient.emergencyContact.name}</strong>
          <small>{patient.emergencyContact.relation}</small>
        </div>
        <a href={`tel:${patient.emergencyContact.phone}`} aria-label="Call emergency contact">
          <Phone size={16} />
        </a>
      </div>
      <p className="emergency-phone">{patient.emergencyContact.phone}</p>
    </section>
  )
}
