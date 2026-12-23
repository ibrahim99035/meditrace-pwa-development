'use client'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
export function VitalsChart({ readings }: { readings: { date: string; bloodPressure: string }[] }) {
  const data = readings.map((r) => {
    const parsed = new Date(r.date)
    const time = Number.isNaN(parsed.getTime())
      ? r.date
      : `${String(parsed.getUTCHours()).padStart(2, '0')}:${String(parsed.getUTCMinutes()).padStart(2, '0')}`
    return {
      time,
      systolic: Number(r.bloodPressure.split('/')[0]),
      diastolic: Number(r.bloodPressure.split('/')[1]),
    }
  })
  return (
    <div className="vitals-chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 8, left: -22, bottom: 0 }}>
          <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#edf1f3" />
          <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fill: '#9aa3af', fontSize: 10 }} />
          <YAxis domain={[50, 180]} axisLine={false} tickLine={false} tick={{ fill: '#9aa3af', fontSize: 10 }} />
          <Tooltip />
          <Line type="monotone" dataKey="systolic" stroke="#29ad9c" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
          <Line type="monotone" dataKey="diastolic" stroke="#8bcfc4" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
