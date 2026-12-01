'use client'

import { useEffect, useState } from 'react'
import { Camera, CameraOff } from 'lucide-react'
import { Capacitor } from '@capacitor/core'

type Diagnostics = {
  secure: string
  detector: string
  media: string
  permission: string
  cameras: string[]
  userAgent: string
  platform: string
  mlkit: string
  displayMode: string
  webView: string
}

export function CameraDiagnostics() {
  const [details, setDetails] = useState<Diagnostics>({
    secure: 'Checking…',
    detector: 'Checking…',
    media: 'Checking…',
    permission: 'Checking…',
    cameras: [],
    userAgent: '',
    platform: 'Checking…',
    mlkit: 'Checking…',
    displayMode: 'Checking…',
    webView: 'No',
  })
  const [status, setStatus] = useState('')
  const [testing, setTesting] = useState(false)

  const refresh = async () => {
    const media = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)
    let permission = 'Not available'
    let cameras: string[] = []
    if (media) {
      try {
        const result = await navigator.permissions.query({ name: 'camera' as PermissionName })
        permission = result.state
      } catch {
        permission = 'Browser does not expose camera permission state'
      }
      try {
        cameras = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'videoinput').map((device, index) => device.label || `Camera ${index + 1}`)
      } catch {
        cameras = []
      }
    }

    let mlkit = 'Not available'
    let platform = 'web'
    if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
      platform = Capacitor.getPlatform()
      try {
        const { BarcodeScanner } = await import('@capacitor-mlkit/barcode-scanning')
        const support = await BarcodeScanner.isSupported()
        mlkit = support.supported ? 'Supported' : 'Not supported'
      } catch {
        mlkit = 'Not available'
      }
    }

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
    const webView = /wv|wv\)/.test(ua) || /Android.*Version\/[\d.]+ Safari/.test(ua) ? 'Yes (WebView hint)' : 'No'

    setDetails({
      secure: window.isSecureContext ? 'Yes' : 'No',
      detector: typeof window !== 'undefined' && 'BarcodeDetector' in window ? 'Available' : 'Not available (ZXing fallback)',
      media: media ? 'Available' : 'Not available',
      permission,
      cameras,
      userAgent: ua,
      platform,
      mlkit,
      displayMode: typeof window !== 'undefined' ? window.matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser' : 'unknown',
      webView,
    })
  }

  useEffect(() => { void refresh() }, [])

  const testCamera = async () => {
    setTesting(true)
    setStatus('')
    let stream: MediaStream | undefined
    try {
      if (!window.isSecureContext) throw new Error('Use the app over HTTPS to access the camera.')
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser does not expose camera access.')
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      setStatus('Camera opened successfully. The test stream has been stopped.')
    } catch (error) {
      const name = error instanceof Error ? error.name : ''
      setStatus(name === 'NotAllowedError' ? 'Permission denied. Allow camera access in browser or Android app settings.' : name === 'NotFoundError' ? 'No camera found on this device.' : name === 'NotReadableError' ? 'Camera is already in use by another app.' : error instanceof Error ? error.message : 'Camera test failed.')
    } finally {
      stream?.getTracks().forEach((track) => track.stop())
      setTesting(false)
      await refresh()
    }
  }

  const rows: Array<[string, string]> = [
    ['Platform', details.platform],
    ['Secure context', details.secure],
    ['BarcodeDetector', details.detector],
    ['ML Kit', details.mlkit],
    ['mediaDevices.getUserMedia', details.media],
    ['Camera permission', details.permission],
    ['Display mode', details.displayMode],
    ['WebView hint', details.webView],
    ['User agent', details.userAgent],
  ]
  return (
    <div className="scan-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> DEVICE CHECK</div>
          <h1>Camera diagnostics</h1>
          <p>Check browser and APK camera support before scanning.</p>
        </div>
      </div>
      <section className="panel">
        <div className="diagnostic-list">
          {rows.map(([label, value]) => (
            <div className="diagnostic-row" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
          <div className="diagnostic-row">
            <span>Detected cameras</span>
            <strong>{details.cameras.length ? details.cameras.join(', ') : 'None listed or permission not granted'}</strong>
          </div>
        </div>
        <div className="form-actions" style={{ marginTop: 18 }}>
          <button className="button button-primary" onClick={testCamera} disabled={testing}>
            {testing ? <CameraOff size={15} /> : <Camera size={15} />} {testing ? 'Testing…' : 'Test camera'}
          </button>
          <button className="button button-quiet" onClick={refresh}>
            Refresh diagnostics
          </button>
        </div>
        {status && <p className="scan-error" role="status">{status}</p>}
      </section>
    </div>
  )
}
