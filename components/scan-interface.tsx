'use client'

import { Capacitor } from '@capacitor/core'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Camera, CameraOff, FileImage, QrCode, Search, ShieldCheck } from 'lucide-react'
import type { PatientSummary } from '@/lib/data/types'

type CodeDetector = { detect: (source: HTMLVideoElement | HTMLImageElement) => Promise<Array<{ rawValue?: string }>> }
type CodeDetectorConstructor = new (options: { formats: string[] }) => CodeDetector

type CameraState = 'ready' | 'starting' | 'unsupported' | 'insecure' | 'permission' | 'missing' | 'busy' | 'error'

function resolvePatientCode(value: string) {
  const pathMatch = value.match(/\/patients\/([^/?#]+)/i)
  return pathMatch?.[1] ?? value.trim()
}

function cameraMessage(state: CameraState) {
  if (state === 'insecure') return 'Camera access needs a secure HTTPS connection. Open this app from its HTTPS address.'
  if (state === 'permission') return 'Camera access was blocked. Allow camera access in your browser or Android app settings, then try again.'
  if (state === 'missing') return 'No camera was found. Connect a camera or use Take photo or manual entry.'
  if (state === 'busy') return 'The camera is being used by another app. Close it and try again.'
  if (state === 'unsupported') return 'Live scanning is not supported here. Use Take photo or enter a patient ID or wristband ID.'
  return 'The camera could not start. Use Take photo or enter a patient ID or wristband ID.'
}

export function ScanInterface({ patients }: { patients: PatientSummary[] }) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const readerControls = useRef<{ stop: () => void } | null>(null)
  const timer = useRef<number | null>(null)
  const live = useRef(false)
  const [active, setActive] = useState(false)
  const [cameraState, setCameraState] = useState<CameraState>('ready')
  const [query, setQuery] = useState('')
  const [manualError, setManualError] = useState('')
  const [photoError, setPhotoError] = useState('')

  const stopCamera = () => {
    live.current = false
    if (timer.current !== null) window.clearTimeout(timer.current)
    readerControls.current?.stop()
    readerControls.current = null
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
    if (video.current) video.current.srcObject = null
    setActive(false)
  }

  const openRecord = (value: string) => {
    const id = resolvePatientCode(value)
    if (!id) return false
    window.location.assign(`/patients/${encodeURIComponent(id)}`)
    return true
  }

  const startWebCamera = async () => {
    if (!window.isSecureContext) { setCameraState('insecure'); return }
    if (!navigator.mediaDevices?.getUserMedia) { setCameraState('unsupported'); return }
    const Detector = (window as Window & { BarcodeDetector?: CodeDetectorConstructor }).BarcodeDetector
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      if (!video.current) throw new Error('Video preview is unavailable.')
      video.current.srcObject = stream.current
      await video.current.play()
      live.current = true
      setActive(true)
      setCameraState('ready')
      if (Detector) {
        const detector = new Detector({ formats: ['qr_code'] })
        const scanFrame = async () => {
          if (!live.current || !video.current) return
          try {
            const codes = await detector.detect(video.current)
            if (codes[0]?.rawValue) { const value = codes[0].rawValue; stopCamera(); openRecord(value); return }
          } catch { setCameraState('error') }
          if (live.current) timer.current = window.setTimeout(scanFrame, 350)
        }
        void scanFrame()
      } else {
        const { BrowserQRCodeReader } = await import('@zxing/browser')
        const reader = new BrowserQRCodeReader()
        const controls = await reader.decodeFromStream(stream.current, video.current, (result) => {
          const value = result?.getText()
          if (value && live.current) { stopCamera(); openRecord(value) }
        })
        readerControls.current = controls
        if (!live.current) controls.stop()
      }
    } catch (error) {
      const name = error instanceof Error ? error.name : ''
      stopCamera()
      setCameraState(name === 'NotAllowedError' || name === 'SecurityError' ? 'permission' : name === 'NotFoundError' ? 'missing' : name === 'NotReadableError' || name === 'AbortError' ? 'busy' : 'error')
    }
  }

  const startCamera = async () => {
    setCameraState('starting')
    setManualError('')
    if (Capacitor.isNativePlatform()) {
      try {
        const { BarcodeScanner, BarcodeFormat } = await import('@capacitor-mlkit/barcode-scanning')
        const support = await BarcodeScanner.isSupported()
        if (!support.supported) { await startWebCamera(); return }
        const permission = await BarcodeScanner.requestPermissions()
        if (permission.camera !== 'granted') { setCameraState('permission'); return }
        const result = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] })
        const value = result.barcodes[0]?.rawValue
        if (value) openRecord(value)
        else setCameraState('ready')
      } catch (error) {
        const name = error instanceof Error ? error.name : ''
        if (name === 'NotAllowedError' || name === 'SecurityError') setCameraState('permission')
        else await startWebCamera()
      }
      return
    }
    await startWebCamera()
  }

  const decodePhoto = async (file?: File) => {
    if (!file) return
    setPhotoError('')
    let objectUrl: string | undefined
    try {
      const image = new Image()
      objectUrl = URL.createObjectURL(file)
      image.src = objectUrl
      await image.decode()
      const Detector = (window as Window & { BarcodeDetector?: CodeDetectorConstructor }).BarcodeDetector
      let value: string | undefined
      if (Detector) value = (await new Detector({ formats: ['qr_code'] }).detect(image))[0]?.rawValue
      else {
        const { BrowserQRCodeReader } = await import('@zxing/browser')
        value = (await new BrowserQRCodeReader().decodeFromImageElement(image)).getText()
      }
      if (!value) throw new Error('No QR code was found in that photo. Try a sharper image or enter the ID manually.')
      openRecord(value)
    } catch (error) {
      setPhotoError(error instanceof Error && error.message.includes('No QR') ? error.message : 'That image could not be decoded. Try another photo or enter the ID manually.')
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }

  useEffect(() => () => {
    live.current = false
    if (timer.current !== null) window.clearTimeout(timer.current)
    stream.current?.getTracks().forEach((track) => track.stop())
  }, [])

  const normalizedQuery = query.trim().toLowerCase()
  const matches = patients.filter((patient) => normalizedQuery && `${patient.fullName} ${patient.id} ${patient.wristbandId ?? ''}`.toLowerCase().includes(normalizedQuery)).slice(0, 6)
  const exactMatch = patients.find((patient) => patient.id.toLowerCase() === normalizedQuery || patient.wristbandId?.toLowerCase() === normalizedQuery)

  return <div className="scan-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>QUICK ACCESS</div><h1>Scan a patient</h1><p>Scan a patient&apos;s MediTrace QR code to open their record.</p></div><Link className="button button-quiet" href="/scan/diagnostics">Camera diagnostics <ArrowRight size={14}/></Link></div>
    <div className="scan-layout">
      <section className="panel scanner-panel">
        <div className="scanner-heading"><span className="section-icon"><QrCode size={18}/></span><div><h2>QR code scanner</h2><p>Use your device camera to scan a code</p></div></div>
        <div className={`camera-area ${active ? 'camera-active' : ''}`}>
          <video ref={video} aria-label="Camera QR scanner" muted playsInline/>
          {active ? <><div className="scan-frame"><i/><i/><i/><i/></div><div className="camera-hint">Position the QR code inside the frame</div></> : <div className="camera-placeholder"><span><Camera size={28}/></span><strong>{cameraState === 'starting' ? 'Starting camera…' : 'Camera ready when you are'}</strong><small>Your camera is only used to scan MediTrace QR codes.</small></div>}
        </div>
        {cameraState !== 'ready' && cameraState !== 'starting' && <p className="scan-error" role="status">{cameraMessage(cameraState)}</p>}
        <div className="qr-action-row scan-actions"><button className={`button ${active ? 'button-quiet' : 'button-primary'} scan-start`} onClick={active ? stopCamera : startCamera} disabled={cameraState === 'starting'}>{active ? <><CameraOff size={16}/> Stop camera</> : <><Camera size={16}/> Start camera</>}</button><label className="button button-quiet photo-button"><FileImage size={15}/> Take photo<input className="sr-only" type="file" accept="image/*" capture="environment" aria-label="Take or choose a QR code photo" onChange={(event) => decodePhoto(event.target.files?.[0])}/></label></div>
        {photoError && <p className="scan-error" role="alert">{photoError}</p>}
        <p className="privacy-line"><ShieldCheck size={14}/> Camera access is local. No images are stored or uploaded.</p>
      </section>
      <section className="panel search-panel">
        <div className="scanner-heading"><span className="section-icon teal"><Search size={17}/></span><div><h2>Find a patient manually</h2><p>Search by patient name, patient ID, or wristband ID</p></div></div>
        <form className="patient-search manual-search" onSubmit={(event) => { event.preventDefault(); setManualError(''); if (exactMatch) openRecord(exactMatch.id); else if (normalizedQuery) { setManualError('No patient matched that ID or wristband. Check it and try again.'); } }}><Search size={16}/><input value={query} onChange={(event) => { setQuery(event.target.value); setManualError('') }} placeholder="Try Amira, PT-000123, or wristband ID" aria-label="Search patient name, ID, or wristband ID"/><button className="sr-only" type="submit">Find patient</button></form>
        {manualError && <p className="scan-error" role="alert">{manualError}</p>}
        <div className="manual-results">{matches.map((patient) => <Link href={`/patients/${patient.id}`} key={patient.id} className="manual-result"><span className="avatar">{patient.fullName.split(' ').map((name) => name[0]).slice(0, 2).join('')}</span><span><strong>{patient.fullName}{patient.isNew && <span className="new-record-badge">New</span>}</strong><small>{patient.id}{patient.wristbandId ? ` · ${patient.wristbandId}` : ''}</small></span><ArrowRight size={15}/></Link>)}{query && matches.length === 0 && !manualError && <p className="muted-copy">No matching names. Press Enter to look up this patient ID or wristband ID.</p>}</div>
        <div className="scan-fallback-note">If the camera is unavailable, take a photo of the QR code or enter the patient ID or wristband ID above.</div>
      </section>
    </div>
  </div>
}
