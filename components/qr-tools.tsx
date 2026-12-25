'use client'
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import JSZip from 'jszip'
import { Download, Printer, Copy, Check, QrCode } from 'lucide-react'
import type { PatientSummary } from '@/lib/data/types'
import { patientQrUrl } from '@/lib/scan/qr-url'
import { formatDate } from '@/lib/format'

export function PatientQr({ patient }: { patient: PatientSummary }) {
  const [svg, setSvg] = useState('')
  const [png, setPng] = useState('')
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const url = patientQrUrl(window.location.origin, patient.id)
    setLink(url)
    QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'H', margin: 1, color: { dark: '#172b35', light: '#ffffff' } }).then(setSvg)
    QRCode.toDataURL(url, { errorCorrectionLevel: 'H', margin: 1, width: 640, color: { dark: '#172b35', light: '#ffffff' } }).then(setPng)
  }, [patient.id])

  const copy = async () => {
    await navigator.clipboard.writeText(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }
  const download = (data: string, name: string, type: string) => {
    const a = document.createElement('a')
    a.href = type === 'image/svg+xml' ? URL.createObjectURL(new Blob([data], { type })) : data
    a.download = name
    a.click()
    if (type === 'image/svg+xml') URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <div className="qr-card-print">
        <div className="qr-card-brand">
          <span className="brand-mark"><QrCode size={15} /></span>
          <strong>MediTrace</strong>
          <span>SECURE PATIENT ID</span>
        </div>
        <div className="qr-image" dangerouslySetInnerHTML={{ __html: svg }} />
        <h2>{patient.fullName}{patient.isNew && <span className="new-record-badge">New</span>}</h2>
        <span className="qr-patient-meta">
          <span className="qr-patient-id">{patient.wristbandId ?? patient.id}</span>
          <span className="qr-blood-type">Blood type <strong>{patient.bloodType}</strong></span>
        </span>
        <div className="qr-identity-grid">
          <div className="qr-identity-item">
            <span>Date of birth</span>
            <strong>{formatDate(patient.dob)}</strong>
          </div>
          <div className="qr-identity-item">
            <span>Emergency contact</span>
            <strong>{patient.emergencyContact.name}</strong>
            <small>
              {patient.emergencyContact.relation} · {patient.emergencyContact.phone}
            </small>
          </div>
        </div>
        <div className="qr-scan-note">Scan to open patient record (scan password required)</div>
      </div>
      <div className="qr-action-row">
        <button className="button button-primary" disabled={!png} onClick={() => download(png, `${patient.id}-qr.png`, 'image/png')}><Download size={15} /> Download PNG</button>
        <button className="button button-quiet" disabled={!svg} onClick={() => download(svg, `${patient.id}-qr.svg`, 'image/svg+xml')}><Download size={15} /> Download SVG</button>
        <button className="button button-quiet" onClick={() => window.print()}><Printer size={15} /> Print</button>
        <button className="button button-quiet" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy link'}</button>
      </div>
      <p className="qr-privacy-note">This QR code links to the password-protected patient lookup only. No patient information is stored in the code itself. Blood type, date of birth, and emergency contact are printed on the label.</p>
    </>
  )
}

export function QrBatch({ patients }: { patients: PatientSummary[] }) {
  const [svgs, setSvgs] = useState<Record<string, string>>({})
  const [layout, setLayout] = useState<'labels' | 'cards'>('labels')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    Promise.all(
      patients.map(async (p) => [
        p.id,
        await QRCode.toString(patientQrUrl(window.location.origin, p.id), {
          type: 'svg',
          errorCorrectionLevel: 'H',
          margin: 1,
          color: { dark: '#172b35', light: '#ffffff' },
        }),
      ] as const),
    ).then((entries) => {
      if (live) setSvgs(Object.fromEntries(entries))
    })
    return () => { live = false }
  }, [patients])

  const downloadZip = async () => {
    setBusy(true)
    try {
      const zip = new JSZip()
      for (const p of patients) {
        const svg = await QRCode.toString(patientQrUrl(window.location.origin, p.id), { type: 'svg', errorCorrectionLevel: 'H', margin: 1 })
        zip.file(`${p.id}-qr.svg`, svg)
      }
      const blob = await zip.generateAsync({ type: 'blob' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'meditrace-qr-codes.zip'
      a.click()
      URL.revokeObjectURL(a.href)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="batch-toolbar">
        <div><span className="batch-count">{patients.length}</span><span> QR labels ready</span></div>
        <div>
          <button className={`button ${layout === 'labels' ? 'button-primary' : 'button-quiet'}`} onClick={() => setLayout('labels')}>Label sheet</button>
          <button className={`button ${layout === 'cards' ? 'button-primary' : 'button-quiet'}`} onClick={() => setLayout('cards')}>Large cards</button>
          <button className="button button-quiet" disabled={busy} onClick={downloadZip}><Download size={15} />{busy ? 'Preparing…' : 'Download all as ZIP'}</button>
          <button className="button button-primary" onClick={() => window.print()}><Printer size={15} /> Print sheet</button>
        </div>
      </div>
      <div className={`batch-sheet ${layout === 'cards' ? 'large-cards' : 'label-sheet'}`}>
        {patients.map((p) => (
          <article className="batch-label" key={p.id}>
            <div className="batch-qr" dangerouslySetInnerHTML={{ __html: svgs[p.id] || '' }} />
            <div className="batch-patient">
              <strong>{p.fullName}{p.isNew && <span className="new-record-badge">New</span>}</strong>
              <span className="batch-patient-id">{p.wristbandId ?? p.id}</span>
              <div className="batch-clinical-line">
                <span className="batch-blood-type">Blood type {p.bloodType}</span>
                <span className="batch-dob">DOB {formatDate(p.dob)}</span>
              </div>
              <span className="batch-emergency">
                <b>Emergency:</b> {p.emergencyContact.name} · {p.emergencyContact.relation} · {p.emergencyContact.phone}
              </span>
            </div>
            <small>MEDI<span>TRACE</span></small>
          </article>
        ))}
      </div>
    </>
  )
}
