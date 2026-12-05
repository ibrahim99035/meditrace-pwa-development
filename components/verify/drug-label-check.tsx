'use client'

import { useEffect, useRef, useState } from 'react'
import { FileImage } from 'lucide-react'
import type { MedicationOrder } from '@/lib/data/types'
import { matchDrugLabel, type DrugLabelMatch } from '@/lib/ocr/drug-label'
import { recognizeLabel, type OcrProgress } from '@/lib/ocr/tesseract'

type DrugLabelCheckProps = {
  order: MedicationOrder
}

const INITIAL_PROGRESS: OcrProgress = { status: '', progress: 0 }

function progressText({ status, progress }: OcrProgress): string {
  switch (status) {
    case 'loading tesseract core':
      return 'Loading OCR engine…'
    case 'initializing tesseract':
      return 'Starting OCR engine…'
    case 'loading language traineddata':
      return 'Loading English text data…'
    case 'initializing api':
      return 'Preparing OCR…'
    case 'recognizing text':
      return `Reading label… ${progress}%`
    default:
      return 'Reading label…'
  }
}

function matchText(match: DrugLabelMatch): string {
  if (match === 'match') return 'Label appears to match the selected order.'
  if (match === 'mismatch') return 'Label does not match the selected order. Check the drug.'
  return 'Could not read a drug name. Check the label manually.'
}

export function DrugLabelCheck({ order }: DrugLabelCheckProps) {
  const [text, setText] = useState('')
  const [match, setMatch] = useState<DrugLabelMatch | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<OcrProgress>(INITIAL_PROGRESS)
  const [error, setError] = useState<string | null>(null)
  const scanIdRef = useRef(0)

  useEffect(() => {
    scanIdRef.current += 1
    setText('')
    setMatch(null)
    setBusy(false)
    setProgress(INITIAL_PROGRESS)
    setError(null)
  }, [order.id])

  const scan = async (file: File) => {
    const scanId = scanIdRef.current + 1
    scanIdRef.current = scanId
    setBusy(true)
    setError(null)
    setText('')
    setMatch(null)
    setProgress(INITIAL_PROGRESS)

    try {
      const recognized = await recognizeLabel(file, (next) => {
        if (scanIdRef.current === scanId) setProgress(next)
      })
      if (scanIdRef.current !== scanId) return
      const trimmed = recognized.trim()
      setText(trimmed)
      setMatch(matchDrugLabel(trimmed, order))
    } catch {
      if (scanIdRef.current !== scanId) return
      setError('Label scan is unavailable. Check the label manually.')
    } finally {
      if (scanIdRef.current === scanId) setBusy(false)
    }
  }

  const handleFile = (file: File | undefined) => {
    if (file) void scan(file)
  }

  return (
    <div className="drug-label-check">
      <div className="drug-label-head">
        <div>
          <h3>Drug label check</h3>
          <p>Optional. Photograph the label to compare it with {order.drugName}.</p>
        </div>
        <button
          type="button"
          className="button button-quiet"
          onClick={() => document.getElementById('drug-label-photo')?.click()}
          disabled={busy}
        >
          <FileImage size={14} />
          {busy ? 'Reading…' : 'Scan label'}
        </button>
        <input
          id="drug-label-photo"
          className="sr-only"
          type="file"
          accept="image/*"
          capture="environment"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            handleFile(file)
          }}
        />
      </div>

      {busy && (
        <div className="drug-label-progress" role="status">
          <span>{progressText(progress)}</span>
        </div>
      )}
      {busy && progress.status === 'recognizing text' && (
        <div className="drug-label-bar" aria-hidden="true">
          <span style={{ width: `${progress.progress}%` }} />
        </div>
      )}
      {busy && progress.status !== 'recognizing text' && (
        <p className="drug-label-note">The first scan downloads the OCR engine and may take a moment.</p>
      )}

      {error && (
        <p className="drug-label-note" role="alert">
          {error}
        </p>
      )}

      {match && (
        <p className={`drug-label-match ${match}`} role="status">
          {matchText(match)}
        </p>
      )}

      {text && (
        <details>
          <summary className="drug-label-note">Extracted text</summary>
          <pre className="drug-label-text">{text}</pre>
        </details>
      )}

      <p className="drug-label-note">The label check is a warning only. The nurse still confirms the six rights.</p>
    </div>
  )
}
