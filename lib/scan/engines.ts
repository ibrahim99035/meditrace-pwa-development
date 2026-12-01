import { Capacitor } from '@capacitor/core'

export type ScanEngine = 'mlkit' | 'barcode-detector' | 'zxing'

export type CameraFailure = 'unsupported' | 'insecure' | 'permission' | 'missing' | 'busy' | 'error' | 'cancelled'

export class CameraError extends Error {
  code: CameraFailure

  constructor(code: CameraFailure, message?: string) {
    super(message ?? code)
    this.name = 'CameraError'
    this.code = code
  }
}

type BarcodeDetectorResult = Array<{ rawValue?: string }>
type BarcodeDetectorInstance = { detect: (source: HTMLVideoElement | HTMLImageElement) => Promise<BarcodeDetectorResult> }
type BarcodeDetectorConstructor = new (options: { formats: string[] }) => BarcodeDetectorInstance

function detectorConstructor() {
  return (window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector
}

export function detectEngine(): ScanEngine {
  if (Capacitor.isNativePlatform()) return 'mlkit'
  if (typeof window !== 'undefined' && detectorConstructor()) return 'barcode-detector'
  return 'zxing'
}

export function cameraFailure(error: unknown): CameraFailure {
  if (error instanceof CameraError) return error.code
  const name = error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'permission'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing'
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy'
  return 'error'
}

export async function startNativeScan(): Promise<string | null> {
  const { BarcodeScanner, BarcodeFormat } = await import('@capacitor-mlkit/barcode-scanning')
  const support = await BarcodeScanner.isSupported()
  if (!support.supported) throw new CameraError('unsupported', 'ML Kit barcode scanning is not supported on this device.')

  const permission = await BarcodeScanner.checkPermissions()
  const granted = permission.camera === 'granted' ? permission : await BarcodeScanner.requestPermissions()
  if (granted.camera !== 'granted') throw new CameraError('permission', 'Camera permission was not granted.')

  const result = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] })
  return result.barcodes[0]?.rawValue ?? null
}

export type WebScanHandlers = {
  onCode: (value: string) => void
  onError?: (error: unknown) => void
}

export async function startWebScan(video: HTMLVideoElement, handlers: WebScanHandlers): Promise<{ stop: () => void; engine: ScanEngine }> {
  if (!window.isSecureContext) throw new CameraError('insecure', 'Camera access needs HTTPS.')
  if (!navigator.mediaDevices?.getUserMedia) throw new CameraError('unsupported', 'This browser does not expose camera access.')

  let active = true
  let timer: number | null = null
  let controls: { stop: () => void } | null = null

  const stop = () => {
    active = false
    if (timer !== null) window.clearTimeout(timer)
    timer = null
    controls?.stop()
    controls = null
    const stream = video.srcObject as MediaStream | null
    stream?.getTracks().forEach((track) => track.stop())
    video.srcObject = null
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
    video.srcObject = stream
    await video.play()

    const Detector = detectorConstructor()
    if (Detector) {
      const detector = new Detector({ formats: ['qr_code'] })
      const scanFrame = async () => {
        if (!active) return
        try {
          const codes = await detector.detect(video)
          if (codes[0]?.rawValue) {
            handlers.onCode(codes[0].rawValue)
            stop()
            return
          }
        } catch (error) {
          handlers.onError?.(error)
        }
        if (active) timer = window.setTimeout(scanFrame, 350)
      }
      void scanFrame()
      return { stop, engine: 'barcode-detector' }
    }

    const { BrowserQRCodeReader } = await import('@zxing/browser')
    const reader = new BrowserQRCodeReader()
    controls = await reader.decodeFromStream(stream, video, (result) => {
      const value = result?.getText()
      if (value && active) {
        handlers.onCode(value)
        stop()
      }
    })
    if (!active) controls.stop()
    return { stop, engine: 'zxing' }
  } catch (error) {
    stop()
    throw new CameraError(cameraFailure(error), error instanceof Error ? error.message : 'The camera could not start.')
  }
}

export async function decodeImageFile(file: File): Promise<string | null> {
  const image = new Image()
  const objectUrl = URL.createObjectURL(file)
  try {
    image.src = objectUrl
    await image.decode()
    const Detector = detectorConstructor()
    if (Detector) {
      const codes = await new Detector({ formats: ['qr_code'] }).detect(image)
      return codes[0]?.rawValue ?? null
    }
    const { BrowserQRCodeReader } = await import('@zxing/browser')
    return (await new BrowserQRCodeReader().decodeFromImageElement(image)).getText() || null
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function cameraMessage(failure: CameraFailure | null): string {
  if (!failure) return ''
  if (failure === 'insecure') return 'Camera access needs a secure HTTPS connection. Open this app from its HTTPS address.'
  if (failure === 'permission') return 'Camera access was blocked. Allow camera access in your browser or Android app settings, then try again.'
  if (failure === 'missing') return 'No camera was found. Connect a camera or use Take photo or manual entry.'
  if (failure === 'busy') return 'The camera is being used by another app. Close it and try again.'
  if (failure === 'unsupported') return 'Live scanning is not supported here. Use Take photo or enter an ID manually.'
  return 'The camera could not start. Use Take photo or manual entry.'
}
