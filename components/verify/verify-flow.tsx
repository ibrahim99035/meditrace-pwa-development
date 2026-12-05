'use client'

import { useCallback, useEffect, useReducer, useState } from 'react'
import { ArrowRight as ArrowRightIcon, Check } from 'lucide-react'
import { useLocale } from '@/components/locale-provider'
import { parseScannedCode } from '@/lib/scan/parse-code'
import { useScanner } from '@/components/scan/use-scanner'
import { AlertScreen } from '@/components/verify/alert-screen'
import { DemoScenarios } from '@/components/verify/demo-scenarios'
import { RightsChecklist } from '@/components/verify/rights-checklist'
import { VerificationHistory } from '@/components/verify/verification-history'
import { DrugLabelCheck } from '@/components/verify/drug-label-check'
import { DEMO_SCENARIOS } from '@/lib/data/demo-scenarios'
import type { DemoScenario, PatientSummary } from '@/lib/data/types'
import type { MedicationOrder } from '@/lib/data/types'

type VerifyStep = 'wristband' | 'order' | 'result' | 'rights' | 'done'

type VerifyState = {
  step: VerifyStep
  scannedCode: string | null
  patient: PatientSummary | null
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
      return { ...state, busy: false, patient: action.patient, step: 'order', error: null }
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

type VerifyFlowProps = {
  currentUser: { id: string; name: string; role?: string }
}

export function VerifyFlow({ currentUser: _currentUser }: VerifyFlowProps) {
  const { dir } = useLocale()
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE)
  const [manualValue, setManualValue] = useState('')
  const { videoRef, active, starting, failure, start, stop, scanPhoto } = useScanner({
    onCode: (code) => dispatch({ type: 'SCAN_CODE', code }),
  })

  const isRtl = dir === 'rtl'
  const allRights = ['rightPatient', 'rightDrug', 'rightDose', 'rightRoute', 'rightTime', 'rightDocumentation']
  const rightsComplete = allRights.every((key) => state.rights[key] === true)
  const result = state.result
  const canGoToRights = result !== null && result.status !== 'blocked' && (!result.requiresOverrideReason || Boolean(state.overrideReason.trim()))

  const lookUp = useCallback(async (value: string) => {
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
  }, [])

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

  const handleSelectOrder = (order: MedicationOrder) => {
    dispatch({ type: 'SELECT_ORDER', order })
  }

  const runScenario = useCallback(async (scenario: DemoScenario) => {
    dispatch({ type: 'SCAN_CODE', code: scenario.wristbandId })
    dispatch({ type: 'LOOKUP_REQUEST' })
    try {
      const patientResponse = await fetch(`/api/patients/lookup?wristband=${encodeURIComponent(scenario.wristbandId)}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (!patientResponse.ok) throw new Error('That scenario patient could not be loaded.')
      const patient = (await patientResponse.json()) as PatientSummary

      const orderResponse = await fetch(`/api/orders?id=${encodeURIComponent(scenario.orderId)}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (!orderResponse.ok) throw new Error('That scenario order could not be loaded.')
      const order = (await orderResponse.json()) as MedicationOrder

      dispatch({ type: 'LOOKUP_SUCCESS', patient })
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

  const handleReset = () => {
    dispatch({ type: 'RESET' })
    setManualValue('')
    stop()
  }

  return (
    <div className="verify-flow" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="flow-header">
        <div className="flow-steps">
          {['wristband', 'order', 'result', 'rights', 'done'].map((stepKey) => {
            const activeStep = state.step === stepKey
            const completed =
              ['wristband', 'order', 'result', 'rights', 'done'].indexOf(state.step) >
              ['wristband', 'order', 'result', 'rights', 'done'].indexOf(stepKey)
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

type WristbandStepProps = {
  state: VerifyState
  handleScanStart: () => Promise<void>
  handleManualSubmit: (event: React.FormEvent) => Promise<void>
  manualValue: string
  setManualValue: (value: string) => void
  videoRef: React.RefObject<HTMLVideoElement | null>
  active: boolean
  starting: boolean
  failure: string | null
  stop: () => void
  scanPhoto: (file: File | undefined) => Promise<void>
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
  isRtl,
}: WristbandStepProps) {
  return (
    <section className="verify-step" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="step-panel">
        <h2>Scan wristband</h2>
        <p>Point the camera at the wristband QR code, or enter the wristband ID.</p>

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

        {failure && <p className="scan-error" role="alert">{failure}</p>}
        <button className="button" onClick={active ? stop : handleScanStart} disabled={starting}>
          {active ? 'Stop camera' : 'Start camera'}
        </button>
        <button className="button button-quiet" onClick={() => document.getElementById('verify-photo')?.click()}>
          Take photo
        </button>
        <input
          id="verify-photo"
          className="sr-only"
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(event) => scanPhoto(event.target.files?.[0])}
        />

        <div className="divider">Look up patient</div>
        <form className="manual-form" onSubmit={handleManualSubmit}>
          <input
            value={manualValue}
            onChange={(event) => setManualValue(event.target.value)}
            placeholder="Wristband or patient ID, for example WB-0025 or PT-000025"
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

function ResultStep({ result, overrideReason, setOverrideReason, canGoToRights, onGoToRights, onRescan, isRtl }: ResultStepProps) {
  return (
    <section className="verify-step" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="step-panel">
        <h2>Check result</h2>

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
