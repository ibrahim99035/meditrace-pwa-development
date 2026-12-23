'use client'

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { HeartPulse } from 'lucide-react'
import type { Patient } from '@/lib/data/types'

type VitalsPanelProps = { patient: Patient }

function timeLabel(date: string) {
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return date
  return `${String(parsed.getUTCHours()).padStart(2, '0')}:${String(parsed.getUTCMinutes()).padStart(2, '0')}`
}

function dateTimeLabel(date: string) {
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return date
  return `${parsed.toISOString().slice(0, 10)} ${timeLabel(date)} UTC`
}

export function VitalsPanel({ patient }: VitalsPanelProps) {
  const latest = patient.vitalsHistory.at(-1)
  return (
    <section className="panel detail-section" aria-labelledby="vitals-title">
      <div className="section-title">
        <div>
          <span className="section-icon teal"><HeartPulse size={17} /></span>
          <div>
            <h2 id="vitals-title">Vitals trend</h2>
            <p>Recent measurements, 1–3 hours apart</p>
          </div>
        </div>
        <span className="vital-unit">BLOOD PRESSURE</span>
      </div>
      {patient.vitalsHistory.length ? (
        <>
          <div className="vitals-chart">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart
                data={patient.vitalsHistory.map((r) => {
                  const [systolic, diastolic] = r.bloodPressure.split('/')
                  return {
                    time: timeLabel(r.date),
                    recordedAt: r.date,
                    systolic: Number(systolic) || null,
                    diastolic: Number(diastolic) || null,
                  }
                })}
                margin={{ top: 12, right: 8, left: -22, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#edf1f3" />
                <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fill: '#9aa3af', fontSize: 10 }} />
                <YAxis domain={[50, 180]} axisLine={false} tickLine={false} tick={{ fill: '#9aa3af', fontSize: 10 }} />
                <Tooltip
                  labelFormatter={(_, payload) => {
                    const recordedAt = payload?.[0]?.payload?.recordedAt as string | undefined
                    return recordedAt ? dateTimeLabel(recordedAt) : ''
                  }}
                />
                <Line type="monotone" dataKey="systolic" stroke="#29ad9c" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                <Line type="monotone" dataKey="diastolic" stroke="#8bcfc4" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="vital-summary">
            <div><span>Latest BP</span><strong>{latest?.bloodPressure && latest.bloodPressure !== 'Not recorded' ? <>{latest.bloodPressure}<small> mmHg</small></> : '—'}</strong></div>
            <div><span>Heart rate</span><strong>{latest?.heartRate}<small> bpm</small></strong></div>
            <div><span>SpO₂</span><strong>{latest?.spo2 != null ? <>{latest.spo2}<small>%</small></> : '—'}</strong></div>
            <div><span>Weight</span><strong>{latest?.weightKg != null ? <>{latest.weightKg}<small> kg</small></> : '—'}</strong></div>
          </div>
        </>
      ) : (
        <p className="muted-copy">No vitals recorded yet.</p>
      )}
    </section>
  )
}
