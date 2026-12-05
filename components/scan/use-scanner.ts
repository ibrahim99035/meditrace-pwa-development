'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CameraError, cameraFailure, decodeImageFile, detectEngine, startNativeScan, startWebScan, type CameraFailure, type ScanEngine } from '@/lib/scan/engines'

export function useScanner({ onCode }: { onCode: (raw: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const stopRef = useRef<(() => void) | null>(null)
  const errorsRef = useRef(0)
  const lastCodeRef = useRef<{ value: string; at: number } | null>(null)
  const [active, setActive] = useState(false)
  const [starting, setStarting] = useState(false)
  const [failure, setFailure] = useState<CameraFailure | null>(null)
  const [engine, setEngine] = useState<ScanEngine>(() => detectEngine())

  const stop = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
    setActive(false)
  }, [])

  const clearFailure = useCallback(() => setFailure(null), [])

  const handleCode = useCallback((raw: string) => {
    const now = Date.now()
    const last = lastCodeRef.current
    if (last && last.value === raw && now - last.at < 3000) return
    lastCodeRef.current = { value: raw, at: now }
    onCode(raw)
  }, [onCode])

  const handleDetectError = useCallback(() => {
    errorsRef.current += 1
    if (errorsRef.current >= 3) {
      stopRef.current?.()
      stopRef.current = null
      setActive(false)
      setFailure('error')
    }
  }, [])

  const start = useCallback(async () => {
    if (active || starting) return
    setStarting(true)
    setFailure(null)
    errorsRef.current = 0
    const nextEngine = detectEngine()
    setEngine(nextEngine)

    try {
      if (nextEngine === 'mlkit') {
        const value = await startNativeScan()
        if (value) handleCode(value)
        return
      }
      if (!videoRef.current) throw new CameraError('error', 'Video preview is unavailable.')
      const session = await startWebScan(videoRef.current, { onCode: handleCode, onError: handleDetectError })
      stopRef.current = session.stop
      setEngine(session.engine)
      setActive(true)
    } catch (error) {
      setFailure(cameraFailure(error))
    } finally {
      setStarting(false)
    }
  }, [active, starting, handleCode, handleDetectError])

  const scanPhoto = useCallback(async (file: File | undefined) => {
    if (!file) return
    setFailure(null)
    const value = await decodeImageFile(file)
    if (value) handleCode(value)
    else setFailure('error')
  }, [handleCode])

  useEffect(() => () => {
    stopRef.current?.()
    stopRef.current = null
  }, [])

  return {
    videoRef,
    active,
    starting,
    failure,
    engine,
    start,
    stop,
    scanPhoto,
    clearFailure,
  }
}
