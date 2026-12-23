'use client'

import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { ArrowRight as ArrowRightIcon, Check, LockKeyhole } from 'lucide-react'
import { useLocale } from '@/components/locale-provider'
import { parseScannedCode } from '@/lib/scan/parse-code'
import { useScanner } from '@/components/scan/use-scanner'
import { cameraMessage, type CameraFailure } from '@/lib/scan/engines'
import { AlertScreen } from '@/components/verify/alert-screen'
import { DemoScenarios } from '@/components/verify/demo-scenarios'
import { RightsChecklist } from '@/components/verify/rights-checklist'
import { VerificationHistory } from '@/components/verify/verification-history'
import { DrugLabelCheck } from '@/components/verify/drug-label-check'
import { AllergyList, hasPenicillinAllergy, PenicillinDangerCallout } from '@/components/allergy-danger'
import { DEMO_SCENARIOS } from '@/lib/data/demo-scenarios'
import { extractPatientIdCandidates, type PatientIdCandidate } from '@/lib/ocr/patient-id'
import { recognizePatientId, type OcrProgress } from '@/lib/ocr/tesseract'
import type { DemoScenario, PatientSummary } from '@/lib/data/types'
import type { MedicationOrder } from '@/lib/data/types'

type VerifyStep = 'wristband' | 'password' | 'order' | 'result' | 'rights' | 'done'

type VerifyState = {
  step: VerifyStep
  scannedCode: string | null
  patient: PatientSummary | null
  pendingPatient: PatientSummary | null
  orders: MedicationOrder[]
  selectedOrder: MedicationOrder | null
  result: {
    status: 'ok' | 'warning' | 'blocked'
    alerts: string[]
    summary: string
    drugClass: string | null
    canOverride: boolean
    requiresOverrideReason: boolean
  } | null
  overrideReason: string
  rights: Record<string, boolean>
  busy: boolean
  error: string | null
  success: boolean
}

type VerifyAction =
  | { type: 'SCAN_CODE'; code: string }
  | { type: 'SCAN_ERROR'; message: string }
  | { type: 'MANUAL_ENTER'; value: string }
  | { type: 'LOOKUP_REQUEST' }
  | { type: 'LOOKUP_SUCCESS'; patient: PatientSummary }
  | { type: 'PASSWORD_SUCCESS'; patient: PatientSummary }
  | { type: 'LOOKUP_FAILURE'; message: string }
  | { type: 'ORDERS_LOAD'; orders: MedicationOrder[] }
  | { type: 'SELECT_ORDER'; order: MedicationOrder }
  | { type: 'RUN_VERIFY' }
  | { type: 'VERIFY_SUCCESS'; result: VerifyState['result'] }
  | { type: 'VERIFY_FAILURE'; message: string }
  | { type: 'SET_OVERRIDE'; reason: string }
  | { type: 'TOGGLE_RIGHT'; key: string }
  | { type: 'GO_RIGHTS' }
  | { type: 'CONFIRM_ADMINISTER' }
  | { type: 'ADMINISTER_SUCCESS' }
  | { type: 'ADMINISTER_FAILURE'; message: string }
  | { type: 'RESET' }

const INITIAL_STATE: VerifyState = {
  step: 'wristband',
  scannedCode: null,
  patient: null,
  pendingPatient: null,
  orders: [],
  selectedOrder: null,
  result: null,
  overrideReason: '',
  rights: {},
  busy: false,
  error: null,
  success: false,
}

function reducer(state: VerifyState, action: VerifyAction): VerifyState {
  switch (action.type) {
    case 'SCAN_CODE':
      return { ...state, scannedCode: action.code, error: null }
    case 'SCAN_ERROR':
      return { ...state, error: action.message, busy: false }
    case 'MANUAL_ENTER':
      return { ...state, scannedCode: action.value, error: null }
    case 'LOOKUP_REQUEST':
      return { ...state, busy: true, error: null }
    case 'LOOKUP_SUCCESS':
      return { ...state, busy: false, pendingPatient: action.patient, patient: null, orders: [], selectedOrder: null, result: null, step: 'password', error: null }
    case 'PASSWORD_SUCCESS':
      return { ...state, busy: false, pendingPatient: null, patient: action.patient, step: 'order', error: null }
    case 'LOOKUP_FAILURE':
      return { ...state, busy: false, error: action.message }
    case 'ORDERS_LOAD':
      return { ...state, orders: action.orders, error: null }
    case 'SELECT_ORDER':
      return { ...state, selectedOrder: action.order, error: null }
    case 'RUN_VERIFY':
      return { ...state, busy: true, error: null, result: null }
    case 'VERIFY_SUCCESS':
      return { ...state, busy: false, result: action.result, step: 'result', error: null }
    case 'VERIFY_FAILURE':
      return { ...state, busy: false, error: action.message }
    case 'SET_OVERRIDE':
      return { ...state, overrideReason: action.reason }
    case 'TOGGLE_RIGHT':
      return { ...state, rights: { ...state.rights, [action.key]: !state.rights[action.key] } }
    case 'GO_RIGHTS':
      return { ...state, step: 'rights', error: null }
    case 'CONFIRM_ADMINISTER':
      return { ...state, busy: true, error: null }
    case 'ADMINISTER_SUCCESS':
      return { ...state, busy: false, step: 'done', success: true }
    case 'ADMINISTER_FAILURE':
      return { ...state, busy: false, error: action.message }
    case 'RESET':
      return INITIAL_STATE
    default:
      return state
  }
}

const INITIAL_OCR_PROGRESS: OcrProgress = { status: '', progress: 0 }

function patientIdProgressText({ status, progress }: OcrProgress): string {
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
      return `Reading patient ID… ${progress}%`
    default:
      return 'Reading patient ID…'
  }
}

async function lookupOcrCandidates(candidates: PatientIdCandidate[]): Promise<PatientSummary[]> {
  const seen = new Set<string>()
  const results = await Promise.all(
    candidates.map(async (candidate) => {
      const key = `${candidate.kind}:${candidate.value}`
      if (seen.has(key)) return null
      seen.add(key)

      const parameter = candidate.kind === 'patient' ? 'id' : 'wristband'
      try {
        const response = await fetch(
          `/api/patients/lookup?${parameter}=${encodeURIComponent(candidate.value)}`,
          { credentials: 'same-origin', cache: 'no-store' },
        )
        if (!response.ok) return null
        return (await response.json()) as PatientSummary
      } catch {
        return null
      }
    }),
  )

  const unique = new Map<string, PatientSummary>()
  for (const patient of results) {
    if (patient) unique.set(patient.id, patient)
  }
  return [...unique.values()]
}

type VerifyFlowProps = {
  currentUser: { id: string; name: string; role?: string }
}

export function VerifyFlow({ currentUser: _currentUser }: VerifyFlowProps) {
  const { dir } = useLocale()
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE)
  const [manualValue, setManualValue] = useState('')
  const [ocrBusy, setOcrBusy] = useState(false)
  const [ocrProgress, setOcrProgress] = useState<OcrProgress>(INITIAL_OCR_PROGRESS)
  const [ocrError, setOcrError] = useState<string | null>(null)
  const [ocrText, setOcrText] = useState('')
  const [ocrMatches, setOcrMatches] = useState<PatientSummary[]>([])
  const [scanPassword, setScanPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [unlocking, setUnlocking] = useState(false)
  const ocrRunRef = useRef(0)

  const resetOcr = useCallback(() => {
    ocrRunRef.current += 1
    setOcrBusy(false)
    setOcrProgress(INITIAL_OCR_PROGRESS)
    setOcrError(null)
    setOcrText('')
    setOcrMatches([])
  }, [])

  const lookUp = useCallback(async (value: string) => {
    resetOcr()
    setScanPassword('')
    setPasswordError(null)
    const origin = typeof location !== 'undefined' ? location.origin : ''
    const parsed = parseScannedCode(value, origin)
    if (parsed.kind === 'invalid') {
      dispatch({ type: 'LOOKUP_FAILURE', message: 'No patient matched that wristband. Check the code and try again.' })
      return
    }
    dispatch({ type: 'SCAN_CODE', code: parsed.id })
    dispatch({ type: 'LOOKUP_REQUEST' })
    const lookupUrl = parsed.kind === 'patient'
      ? `/api/patients/lookup?id=${encodeURIComponent(parsed.id)}`
      : `/api/patients/lookup?wristband=${encodeURIComponent(parsed.id)}`
    try {
      const response = await fetch(lookupUrl, {
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (!response.ok) {
        dispatch({ type: 'LOOKUP_FAILURE', message: 'No patient matched that code. Check the code and try again.' })
        return
      }
      const patient = (await response.json()) as PatientSummary
      dispatch({ type: 'LOOKUP_SUCCESS', patient })
    } catch {
      dispatch({ type: 'LOOKUP_FAILURE', message: 'The verification could not be completed. Nothing was recorded.' })
    }
  }, [resetOcr])

  const handleScannedCode = useCallback((code: string) => {
    void lookUp(code)
  }, [lookUp])

  const { videoRef, active, starting, failure, start, stop, scanPhoto, clearFailure } = useScanner({
    onCode: handleScannedCode,
  })

  const isRtl = dir === 'rtl'
  const allRights = ['rightPatient', 'rightDrug', 'rightDose', 'rightRoute', 'rightTime', 'rightDocumentation']
  const rightsComplete = allRights.every((key) => state.rights[key] === true)
  const result = state.result
  const canGoToRights = result !== null && result.status !== 'blocked' && (!result.requiresOverrideReason || Boolean(state.overrideReason.trim()))

  useEffect(() => {
    const patientParam = new URLSearchParams(window.location.search).get('patient')
    if (patientParam) void lookUp(patientParam)
  }, [lookUp])

  const loadOrders = useCallback(async () => {
    if (!state.patient) return
    try {
      const response = await fetch(`/api/orders?patientId=${encodeURIComponent(state.patient.id)}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (!response.ok) throw new Error('That order is no longer available.')
      const orders = (await response.json()) as MedicationOrder[]
      dispatch({ type: 'ORDERS_LOAD', orders })
    } catch (error) {
      dispatch({ type: 'LOOKUP_FAILURE', message: error instanceof Error ? error.message : 'The verification could not be completed. Nothing was recorded.' })
    }
  }, [state.patient])

  const handleScanStart = async () => {
    resetOcr()
    clearFailure()
    try {
      await start()
    } catch {
      // start sets failure internally via the scanner hook
    }
  }

  const handleManualSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const value = manualValue.trim()
    if (!value) return
    dispatch({ type: 'MANUAL_ENTER', value })
    await lookUp(value)
  }

  const runPatientIdOcr = useCallback(async (file: File) => {
    const runId = ocrRunRef.current + 1
    ocrRunRef.current = runId
    clearFailure()
    setOcrBusy(true)
    setOcrProgress(INITIAL_OCR_PROGRESS)
    setOcrError(null)
    setOcrText('')
    setOcrMatches([])

    try {
      const text = await recognizePatientId(file, (next) => {
        if (ocrRunRef.current === runId) setOcrProgress(next)
      })
      if (ocrRunRef.current !== runId) return

      const trimmed = text.trim()
      setOcrText(trimmed)
      const candidates = extractPatientIdCandidates(trimmed).slice(0, 8)
      if (candidates.length === 0) {
        setOcrError('No patient ID or wristband number was found in that image. Retake the photo or enter the ID manually.')
        return
      }

      const patients = await lookupOcrCandidates(candidates)
      if (ocrRunRef.current !== runId) return
      if (patients.length === 0) {
        setOcrError('An ID was read, but no patient matched it. Check the wristband and try again.')
        return
      }
      setOcrMatches(patients)
    } catch {
      if (ocrRunRef.current === runId) {
        setOcrError('The ID scan is unavailable. Check the wristband manually or use the QR code.')
      }
    } finally {
      if (ocrRunRef.current === runId) setOcrBusy(false)
    }
  }, [clearFailure])

  const captureFrameForOcr = useCallback(async () => {
    if (ocrBusy) return
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      setOcrError('The camera preview is not ready yet. Wait a moment and try again.')
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) {
      setOcrError('The camera frame could not be captured. Use a photo or enter the ID manually.')
      return
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', 0.92)
    })
    if (!blob) {
      setOcrError('The camera frame could not be captured. Use a photo or enter the ID manually.')
      return
    }

    await runPatientIdOcr(new File([blob], 'wristband-id.jpg', { type: 'image/jpeg' }))
  }, [ocrBusy, runPatientIdOcr, videoRef])

  const handleOcrRequest = () => {
    if (ocrBusy) return
    if (active) {
      void captureFrameForOcr()
      return
    }
    document.getElementById('verify-ocr-photo')?.click()
  }

  const handleOcrFile = (file: File | undefined) => {
    if (file) void runPatientIdOcr(file)
  }

  const handleUseOcrPatient = (patient: PatientSummary) => {
    resetOcr()
    clearFailure()
    setScanPassword('')
    setPasswordError(null)
    stop()
    dispatch({ type: 'SCAN_CODE', code: patient.id })
    dispatch({ type: 'LOOKUP_SUCCESS', patient })
  }

  const handleSelectOrder = (order: MedicationOrder) => {
    dispatch({ type: 'SELECT_ORDER', order })
  }

  const runScenario = useCallback(async (scenario: DemoScenario) => {
    dispatch({ type: 'SCAN_CODE', code: scenario.wristbandId })
    dispatch({ type: 'LOOKUP_REQUEST' })
    setScanPassword('')
    setPasswordError(null)
    try {
      const patientResponse = await fetch('/api/patients/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ code: scenario.wristbandId, password: scenario.scanPassword ?? '' }),
      })
      const patientBody = await patientResponse.json()
      if (!patientResponse.ok) throw new Error((patientBody as { error?: string }).error || 'That scenario patient could not be unlocked.')
      const patient = (patientBody as { patient: PatientSummary }).patient

      const orderResponse = await fetch(`/api/orders?id=${encodeURIComponent(scenario.orderId)}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (!orderResponse.ok) throw new Error('That scenario order could not be loaded.')
      const order = (await orderResponse.json()) as MedicationOrder

      dispatch({ type: 'PASSWORD_SUCCESS', patient })
      dispatch({ type: 'ORDERS_LOAD', orders: [order] })
      dispatch({ type: 'SELECT_ORDER', order })
      dispatch({ type: 'RUN_VERIFY' })

      const checkResponse = await fetch('/api/verify/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ wristbandId: scenario.wristbandId, orderId: scenario.orderId }),
      })
      const body = await checkResponse.json()
      if (!checkResponse.ok) {
        dispatch({ type: 'VERIFY_FAILURE', message: (body as { error?: string }).error || 'The scenario could not be checked.' })
        return
      }
      dispatch({ type: 'VERIFY_SUCCESS', result: (body as { result: VerifyState['result'] }).result })
    } catch (error) {
      dispatch({ type: 'LOOKUP_FAILURE', message: error instanceof Error ? error.message : 'The scenario could not be checked.' })
    }
  }, [])

  const handleCheckResult = useCallback(async () => {
    if (!state.patient || !state.selectedOrder) return
    dispatch({ type: 'RUN_VERIFY' })
    try {
      const response = await fetch('/api/verify/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          wristbandId: state.patient.wristbandId ?? state.patient.id,
          orderId: state.selectedOrder.id,
        }),
      })
      const body = await response.json()
      if (!response.ok) {
        dispatch({ type: 'VERIFY_FAILURE', message: (body as { error?: string }).error || 'The check could not be completed.' })
        return
      }
      dispatch({ type: 'VERIFY_SUCCESS', result: (body as { result: VerifyState['result'] }).result })
    } catch {
      dispatch({ type: 'VERIFY_FAILURE', message: 'The check could not be completed. Nothing was recorded.' })
    }
  }, [state.patient, state.selectedOrder])

  const handleGoToRights = () => {
    if (!canGoToRights) return
    dispatch({ type: 'GO_RIGHTS' })
  }

  const handleSetOverride = (reason: string) => {
    dispatch({ type: 'SET_OVERRIDE', reason })
  }

  const handleToggleRight = (key: string) => {
    dispatch({ type: 'TOGGLE_RIGHT', key })
  }

  const handleConfirmAdminister = async () => {
    if (!state.patient || !state.selectedOrder || !state.result) return
    if (!rightsComplete) return
    dispatch({ type: 'CONFIRM_ADMINISTER' })
    try {
      const response = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          wristbandId: state.patient.wristbandId ?? state.patient.id,
          orderId: state.selectedOrder.id,
          overrideReason: state.overrideReason.trim() || undefined,
          rights: state.rights,
        }),
      })
      const body = await response.json()
      if (!response.ok) {
        dispatch({ type: 'ADMINISTER_FAILURE', message: (body as { error?: string }).error || 'The verification could not be completed. Nothing was recorded.' })
        return
      }
      dispatch({ type: 'ADMINISTER_SUCCESS' })
    } catch {
      dispatch({ type: 'ADMINISTER_FAILURE', message: 'The verification could not be completed. Nothing was recorded.' })
    }
  }

  const handlePasswordSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const pending = state.pendingPatient
    if (!pending || unlocking) return
    setUnlocking(true)
    setPasswordError(null)
    try {
      const response = await fetch('/api/patients/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ code: pending.id, password: scanPassword }),
      })
      const body = await response.json()
      if (!response.ok) throw new Error((body as { error?: string }).error || 'The scan password could not be checked.')
      dispatch({ type: 'PASSWORD_SUCCESS', patient: (body as { patient: PatientSummary }).patient })
      setScanPassword('')
    } catch (error) {
      setScanPassword('')
      setPasswordError(error instanceof Error ? error.message : 'The scan password could not be checked.')
    } finally {
      setUnlocking(false)
    }
  }

  const handleReset = () => {
    resetOcr()
    clearFailure()
    dispatch({ type: 'RESET' })
    setManualValue('')
    setScanPassword('')
    setPasswordError(null)
    setUnlocking(false)
    stop()
  }

  return (
    <div className="verify-flow" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="flow-header">
        <div className="flow-steps">
          {['wristband', 'password', 'order', 'result', 'rights', 'done'].map((stepKey) => {
            const activeStep = state.step === stepKey
            const completed =
              ['wristband', 'password', 'order', 'result', 'rights', 'done'].indexOf(state.step) >
              ['wristband', 'password', 'order', 'result', 'rights', 'done'].indexOf(stepKey)
            return (
              <div key={stepKey} className={`flow-step ${activeStep ? 'active' : ''} ${completed ? 'completed' : ''}`}>
                <span className="step-badge">{completed ? <Check size={12} /> : stepKey.charAt(0).toUpperCase()}</span>
                <span className="step-label">{stepKey}</span>
              </div>
            )
          })}
        </div>
      </div>

      {state.step === 'wristband' && (
        <WristbandStep
          state={state}
          handleScanStart={handleScanStart}
          handleManualSubmit={handleManualSubmit}
          manualValue={manualValue}
          setManualValue={setManualValue}
          videoRef={videoRef}
          active={active}
          starting={starting}
          failure={failure}
          stop={stop}
          scanPhoto={scanPhoto}
          ocrBusy={ocrBusy}
          ocrProgress={ocrProgress}
          ocrError={ocrError}
          ocrText={ocrText}
          ocrMatches={ocrMatches}
          onOcrRequest={handleOcrRequest}
          onOcrFile={handleOcrFile}
          onUseOcrPatient={handleUseOcrPatient}
          onDismissOcr={resetOcr}
          isRtl={isRtl}
        />
      )}

      {state.step === 'password' && state.pendingPatient && (
        <PasswordStep
          patient={state.pendingPatient}
          password={scanPassword}
          setPassword={(value) => { setScanPassword(value); setPasswordError(null) }}
          error={passwordError}
          busy={unlocking}
          onSubmit={handlePasswordSubmit}
          onBack={handleReset}
          isRtl={isRtl}
        />
      )}

      {state.step === 'wristband' && (
        <DemoScenarios scenarios={DEMO_SCENARIOS} onRun={runScenario} />
      )}

      {state.step === 'wristband' && <VerificationHistory />}

      {state.step === 'order' && (
        <OrderStep state={state} dispatch={dispatch} loadOrders={loadOrders} handleSelectOrder={handleSelectOrder} onCheckResult={handleCheckResult} isRtl={isRtl} />
      )}

      {state.step === 'result' && (
        <ResultStep
          state={state}
          result={result}
          overrideReason={state.overrideReason}
          setOverrideReason={handleSetOverride}
          canGoToRights={canGoToRights}
          onGoToRights={handleGoToRights}
          onRescan={handleReset}
          isRtl={isRtl}
        />
      )}

      {state.step === 'rights' && (
        <RightsStep
          state={state}
          dispatch={dispatch}
          onToggle={handleToggleRight}
          onConfirm={handleConfirmAdminister}
          rightsComplete={rightsComplete}
          isRtl={isRtl}
        />
      )}

      {state.step === 'done' && (
        <DoneStep onReset={handleReset} isRtl={isRtl} />
      )}
    </div>
  )
}

type PasswordStepProps = {
  patient: PatientSummary
  password: string
  setPassword: (value: string) => void
  error: string | null
  busy: boolean
  onSubmit: (event: React.FormEvent) => Promise<void>
  onBack: () => void
  isRtl: boolean
}

function PasswordStep({ patient, password, setPassword, error, busy, onSubmit, onBack, isRtl }: PasswordStepProps) {
  return (
    <section className="verify-step" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="step-panel password-step">
        <div className="password-card-icon"><LockKeyhole size={22} /></div>
        <h2>Enter scan password</h2>
        <p>Confirm {patient.fullName}&apos;s 6-digit scan password before viewing orders or checking administration.</p>
        <div className="password-patient">
          <strong>{patient.fullName}</strong>
          <span>{patient.id}{patient.wristbandId ? ` · Wristband ${patient.wristbandId}` : ''}</span>
        </div>
        <form className="password-form" onSubmit={onSubmit}>
          <label htmlFor="verify-scan-password">6-digit scan password</label>
          <input
            id="verify-scan-password"
            type="password"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            autoComplete="one-time-code"
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="••••••"
          />
          {error && <p className="scan-error" role="alert">{error}</p>}
          <div className="form-actions">
            <button className="button button-quiet" type="button" onClick={onBack}>Back</button>
            <button className="button button-primary" type="submit" disabled={busy || password.length !== 6}>
              {busy ? 'Checking…' : 'Unlock patient'}
            </button>
          </div>
        </form>
        <p className="password-hint">Find the PIN on the patient record or the staff Scan passwords page.</p>
      </div>
    </section>
  )
}

type WristbandStepProps = {
  state: VerifyState
  handleScanStart: () => Promise<void>
  handleManualSubmit: (event: React.FormEvent) => Promise<void>
  manualValue: string
  setManualValue: (value: string) => void
  videoRef: React.RefObject<HTMLVideoElement | null>
  active: boolean
  starting: boolean
  failure: CameraFailure | null
  stop: () => void
  scanPhoto: (file: File | undefined) => Promise<void>
  ocrBusy: boolean
  ocrProgress: OcrProgress
  ocrError: string | null
  ocrText: string
  ocrMatches: PatientSummary[]
  onOcrRequest: () => void
  onOcrFile: (file: File | undefined) => void
  onUseOcrPatient: (patient: PatientSummary) => void
  onDismissOcr: () => void
  isRtl: boolean
}

function WristbandStep({
  state,
  handleScanStart,
  handleManualSubmit,
  manualValue,
  setManualValue,
  videoRef,
  active,
  starting,
  failure,
  stop,
  scanPhoto,
  ocrBusy,
  ocrProgress,
  ocrError,
  ocrText,
  ocrMatches,
  onOcrRequest,
  onOcrFile,
  onUseOcrPatient,
  onDismissOcr,
  isRtl,
}: WristbandStepProps) {
  return (
    <section className="verify-step" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="step-panel">
        <h2>Scan wristband</h2>
        <p>Point the camera at the wristband QR code. If the QR will not scan, use OCR to read the printed patient ID or wristband number.</p>

        <div className="scanner-card">
          <video ref={videoRef} className="scanner-video" autoPlay playsInline muted />
          {active ? (
            <div className="scanner-overlay">
              <div className="scan-frame">
                <i />
                <i />
                <i />
                <i />
              </div>
            </div>
          ) : (
            <div className="scanner-placeholder">{starting ? 'Starting camera…' : 'Camera ready'}</div>
          )}
        </div>

        {failure && (
          <p className="scan-error" role="alert">
            {failure === 'error'
              ? 'No QR code was found or the scan failed. Use Read ID with OCR, take another photo, or enter the ID manually.'
              : cameraMessage(failure)}
          </p>
        )}

        <div className="scan-actions verify-scan-actions">
          <button className="button" onClick={active ? stop : handleScanStart} disabled={starting}>
            {active ? 'Stop camera' : 'Start camera'}
          </button>
          <button className="button button-quiet" onClick={() => document.getElementById('verify-photo')?.click()}>
            Take QR photo
          </button>
          <button className="button button-quiet" onClick={onOcrRequest} disabled={starting || ocrBusy}>
            {ocrBusy ? 'Reading ID…' : active ? 'Read ID from camera' : 'Read ID from photo'}
          </button>
        </div>

        <input
          id="verify-photo"
          className="sr-only"
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            void scanPhoto(file)
          }}
        />
        <input
          id="verify-ocr-photo"
          className="sr-only"
          type="file"
          accept="image/*"
          capture="environment"
          disabled={ocrBusy}
          aria-label="Take or choose a wristband ID photo"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            onOcrFile(file)
          }}
        />

        {ocrBusy && (
          <div className="id-ocr-progress" role="status">
            <span>{patientIdProgressText(ocrProgress)}</span>
            {ocrProgress.status === 'recognizing text' && (
              <div className="id-ocr-bar" aria-hidden="true">
                <span style={{ width: `${ocrProgress.progress}%` }} />
              </div>
            )}
          </div>
        )}
        {ocrBusy && ocrProgress.status !== 'recognizing text' && (
          <p className="id-ocr-note">The first ID scan downloads the OCR engine and may take a moment.</p>
        )}

        {ocrError && <p className="scan-error" role="alert">{ocrError}</p>}

        {ocrMatches.length > 0 && (
          <div className="id-ocr-result" role="status">
            <div>
              <strong>Patient ID read from the image</strong>
              <p>
                {ocrMatches.length > 1
                  ? 'More than one patient matched the text. Choose the patient on the wristband.'
                  : 'Check the wristband and confirm the patient before continuing.'}
              </p>
            </div>
            {ocrMatches.map((patient) => (
              <button
                key={patient.id}
                type="button"
                className="id-ocr-candidate"
                onClick={() => onUseOcrPatient(patient)}
              >
                <span className="avatar">
                  {patient.fullName.split(' ').filter(Boolean).map((name) => name[0]).slice(0, 2).join('')}
                </span>
                <span className="id-ocr-person">
                  <strong>{patient.fullName}</strong>
                  <small>{patient.id}{patient.wristbandId ? ` · ${patient.wristbandId}` : ''}</small>
                </span>
                <span className="id-ocr-use">Use patient</span>
              </button>
            ))}
            <button className="button button-quiet id-ocr-dismiss" type="button" onClick={onDismissOcr}>
              Dismiss
            </button>
          </div>
        )}

        {ocrText && (
          <details className="id-ocr-text">
            <summary>Text read from the image</summary>
            <pre>{ocrText}</pre>
          </details>
        )}

        <div className="divider">Look up patient</div>
        <form className="manual-form" onSubmit={handleManualSubmit}>
          <input
            value={manualValue}
            onChange={(event) => setManualValue(event.target.value)}
            placeholder="Wristband or patient ID, for example 41276 or PT-000001"
            aria-label="Wristband or patient ID"
            disabled={state.busy}
          />
          <button className="button button-primary" type="submit" disabled={state.busy || !manualValue.trim()}>
            Look up patient
          </button>
        </form>

        {state.error && <p className="scan-error" role="alert">{state.error}</p>}
      </div>
    </section>
  )
}

type OrderStepProps = {
  state: VerifyState
  dispatch: React.Dispatch<VerifyAction>
  loadOrders: () => Promise<void>
  handleSelectOrder: (order: MedicationOrder) => void
  onCheckResult: () => Promise<void>
  isRtl: boolean
}

function OrderStep({ state, dispatch, loadOrders, handleSelectOrder, onCheckResult, isRtl }: OrderStepProps) {
  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  return (
    <section className="verify-step" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="step-panel">
        <h2>Choose order</h2>
        <p>Choose the medication order for this pass. The list is not filtered to the scanned patient. Selecting another patient’s order is a wrong-patient event.</p>

        {state.patient && (
          <div className="order-context">
            <strong>Patient identified</strong>: {state.patient.fullName} ({state.patient.id}){state.patient.wristbandId && ` · ${state.patient.wristbandId}`}
            <div className="order-allergies">
              <span>Documented allergies</span>
              <div className="chip-list">
                <AllergyList allergies={state.patient.allergies} documented={state.patient.allergiesDocumented} />
              </div>
            </div>
          </div>
        )}

        <div className="order-list">
          {state.orders.length === 0 && state.busy ? (
            <p>Loading orders…</p>
          ) : state.orders.length === 0 ? (
            <p className="muted-copy">No orders available for this patient.</p>
          ) : (
            state.orders.map((order) => (
              <button key={order.id} className={`order-row ${state.selectedOrder?.id === order.id ? 'selected' : ''}`} onClick={() => handleSelectOrder(order)}>
                <div className="order-info">
                  <div className="order-drug">{order.drugName}</div>
                  <div className="order-meta">
                    <span>{order.dose}</span>
                    <span> · </span>
                    <span>{order.frequency}</span>
                    <span> · </span>
                    <span>{new Date(order.scheduledTime).toLocaleString()}</span>
                    <span> · </span>
                    <span className={`status-pill ${order.status}`}>{order.status}</span>
                  </div>
                  <div className="order-for">Order for {order.patientId.slice(-6)}</div>
                </div>
                <ArrowRightIcon size={14} />
              </button>
            ))
          )}
        </div>

        {state.error && <p className="scan-error" role="alert">{state.error}</p>}

        {state.selectedOrder && <DrugLabelCheck order={state.selectedOrder} />}

        {state.selectedOrder && (
          <div className="form-actions">
            <button className="button button-quiet" onClick={() => dispatch({ type: 'RESET' })}>
              Back
            </button>
            <button className="button button-primary" onClick={onCheckResult} disabled={state.busy}>
              Check result
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

type ResultStepProps = {
  state: VerifyState
  result: VerifyState['result']
  overrideReason: string
  setOverrideReason: (reason: string) => void
  canGoToRights: boolean
  onGoToRights: () => void
  onRescan: () => void
  isRtl: boolean
}

function ResultStep({ state, result, overrideReason, setOverrideReason, canGoToRights, onGoToRights, onRescan, isRtl }: ResultStepProps) {
  const penicillin = hasPenicillinAllergy(state.patient?.allergies)
  return (
    <section className="verify-step" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="step-panel">
        <h2>Check result</h2>

        {penicillin && <PenicillinDangerCallout label={`Penicillin allergy on file for ${state.patient?.fullName ?? 'this patient'} — DANGER`} />}

        {state.patient && (
          <div className="result-allergies">
            <span>Patient allergies</span>
            <div className="chip-list">
              <AllergyList allergies={state.patient.allergies} documented={state.patient.allergiesDocumented} />
            </div>
          </div>
        )}

        <AlertScreen
          status={result?.status ?? 'ok'}
          alerts={result?.alerts ?? []}
          summary={result?.summary ?? ''}
          requiresOverrideReason={result?.requiresOverrideReason ?? false}
          overrideReason={overrideReason}
          setOverrideReason={setOverrideReason}
          canProceed={canGoToRights}
          onProceed={onGoToRights}
          onRescan={onRescan}
        />
      </div>
    </section>
  )
}

type RightsStepProps = {
  state: VerifyState
  dispatch: React.Dispatch<VerifyAction>
  onToggle: (key: string) => void
  onConfirm: () => Promise<void>
  rightsComplete: boolean
  isRtl: boolean
}

function RightsStep({
  state,
  dispatch,
  onToggle,
  onConfirm,
  rightsComplete,
  isRtl,
}: RightsStepProps) {
  return (
    <section className="verify-step" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="step-panel">
        <RightsChecklist rights={state.rights} onToggle={onToggle} />

        {state.error && <p className="scan-error" role="alert">{state.error}</p>}

        <div className="form-actions">
          <button className="button button-quiet" onClick={() => dispatch({ type: 'RESET' })}>
            Back
          </button>
          <button className="button button-primary" onClick={onConfirm} disabled={!rightsComplete || state.busy}>
            {state.busy ? 'Recording…' : 'Confirm administration'}
          </button>
        </div>
      </div>
    </section>
  )
}

function DoneStep({
  onReset,
  isRtl,
}: {
  onReset: () => void
  isRtl: boolean
}) {
  return (
    <section className="verify-step" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="step-panel">
        <div className="done-banner">
          <span style={{ fontSize: 32 }}>✅</span>
          <h2>Verification recorded</h2>
          <p>The result and rights checklist were written to the verification history.</p>
        </div>
        <div className="form-actions">
          <button className="button button-primary" onClick={onReset}>
            Start another verification
          </button>
        </div>
      </div>
    </section>
  )
}
