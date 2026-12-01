'use client'

import { ShieldCheck } from 'lucide-react'
import type { Patient } from '@/lib/data/types'
import { formatDate } from '@/lib/format'

type InsuranceCardProps = { patient: Patient }

export function InsuranceCard({ patient }: InsuranceCardProps) {
  return (
    <section className="panel aside-card" aria-labelledby="insurance-title">
      <div className="aside-heading">
        <span className="section-icon blue"><ShieldCheck size={17} /></span>
        <div>
          <h2 id="insurance-title">Insurance details</h2>
          <p>Coverage information</p>
        </div>
      </div>
      <div className="info-pairs">
        <div><span>Provider</span><strong>{patient.insurance.provider}</strong></div>
        <div><span>Member ID</span><strong>{patient.insurance.policyNumber}</strong></div>
        <div><span>Plan</span><strong>{patient.insurance.coverage}</strong></div>
        <div><span>Valid through</span><strong>{formatDate(patient.insurance.validUntil)}</strong></div>
      </div>
    </section>
  )
}
