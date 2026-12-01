'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight, ClipboardList, QrCode } from 'lucide-react'
import type { PatientSummary } from '@/lib/data/types'
import type { MedicationOrder } from '@/lib/data/types'

type OrdersPanelProps = {
  patient: PatientSummary
}

export function OrdersPanel({ patient }: OrdersPanelProps) {
  const [orders, setOrders] = useState<MedicationOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/orders?patientId=${encodeURIComponent(patient.id)}`, { credentials: 'same-origin', cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Orders could not be loaded.')
        return response.json()
      })
      .then((data) => {
        if (!cancelled) setOrders(data as MedicationOrder[])
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Orders could not be loaded.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [patient.id])

  return (
    <section className="panel orders-panel" aria-labelledby="orders-title">
      <div className="section-title">
        <div>
          <span className="section-icon"><ClipboardList size={17} /></span>
          <div>
            <h2 id="orders-title">Medication orders</h2>
            <p>{orders.length} active prescriptions</p>
          </div>
        </div>
        <Link className="verify-link" href={`/verify?patient=${patient.id}`}>
          <QrCode size={14} /> Verify administration
        </Link>
      </div>

      {loading && <p className="muted-copy">Loading orders…</p>}
      {error && <p className="scan-error" role="alert">{error}</p>}

      {!loading && !error && orders.length === 0 && <p className="muted-copy">No medication orders recorded.</p>}

      {!loading && !error && orders.length > 0 && (
        <div className="med-list">
          {orders.map((order) => (
            <div className="med-row" key={order.id}>
              <span className="med-icon">Rx</span>
              <span>
                <strong>{order.drugName}</strong>
                <small>{order.dose}</small>
              </span>
              <span className="med-frequency">{order.frequency}</span>
              <span className={`status-pill ${order.status}`}>{order.status}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
