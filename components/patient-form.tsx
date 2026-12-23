'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useFieldArray, useForm } from 'react-hook-form'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { patientInputSchema, type PatientFormInput, type PatientInput } from '@/lib/patient-schema'

type PatientFormMode = 'create' | 'edit'

const defaults: PatientFormInput = {
  fullName: '', age: 18, dob: '', sex: 'Female', bloodType: 'O+', phone: '', email: '',
  address: { street: '', city: '', country: 'EG' }, allergies: [], chronicConditions: [], diagnosis: '', chiefComplaint: '', presentHealthHistory: '', medicalHistory: '', surgicalHistory: '', familyHistory: '', medications: [], insurance: { provider: '', policyNumber: '', coverage: '', validUntil: '' }, emergencyContact: { name: '', relation: '', phone: '' }, wristbandId: '',
}

type PatientFormPatient = Omit<PatientFormInput, 'bloodType'> & { id: string; bloodType: string }

type PatientFormProps = {
  mode: PatientFormMode
  patient?: PatientFormPatient
  onSuccess?: (id: string) => void
}

export function PatientForm({ mode, patient, onSuccess }: PatientFormProps) {
  const router = useRouter()
  const [online, setOnline] = useState(true)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const form = useForm<PatientFormInput, unknown, PatientInput>({
    resolver: zodResolver(patientInputSchema),
    defaultValues: (patient as unknown as PatientFormInput | undefined) ?? defaults,
  })
  const allergies = useFieldArray({ control: form.control, name: 'allergies' })
  const medications = useFieldArray({ control: form.control, name: 'medications' })

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update) }
  }, [])

  const submit = form.handleSubmit(async (values) => {
    if (!navigator.onLine) { setOnline(false); setMessage('An internet connection is required.'); return }
    setBusy(true)
    setMessage('')
    try {
      const endpoint = mode === 'create' ? '/api/patients' : `/api/patients/${patient?.id}`
      const method = mode === 'create' ? 'POST' : 'PATCH'
      const response = await fetch(endpoint, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values), cache: 'no-store' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'The record could not be saved.')
      const id = (result as { id?: string }).id ?? patient?.id
      if (id) onSuccess?.(id)
      router.push(`/patients/${id}`)
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The record could not be saved.')
    } finally {
      setBusy(false)
    }
  })

  const dobField = form.register('dob')
  const updateAgeFromDob = (event: React.ChangeEvent<HTMLInputElement>) => {
    const [year, month, day] = event.currentTarget.value.split('-').map(Number)
    dobField.onChange(event)
    if (!year || !month || !day) return
    const today = new Date()
    let age = today.getFullYear() - year
    if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) age -= 1
    form.setValue('age', Math.max(0, age), { shouldDirty: true, shouldValidate: true })
  }

  const fieldError = (name: keyof PatientFormInput) => form.formState.errors[name]?.message?.toString()
  const submitLabel = mode === 'create' ? 'Create patient' : 'Save changes'

  return (
    <form className="patient-form" onSubmit={submit}>
      <p className="form-notice">Demo only: do not enter real patient data.</p>
      {!online && <p className="form-notice" role="status">Online connection required. Nothing will be saved offline.</p>}
      <label>Full name<input {...form.register('fullName')}/>{fieldError('fullName') && <small className="auth-error">{fieldError('fullName')}</small>}</label>
      <label>Age<input type="number" min="0" max="120" readOnly aria-describedby="age-help" {...form.register('age', { valueAsNumber: true })}/><small id="age-help">Calculated from date of birth.</small></label>
      <label>Date of birth<input type="date" max={new Date().toISOString().slice(0, 10)} {...dobField} onChange={updateAgeFromDob}/></label>
      <label>Sex<select {...form.register('sex')}><option>Female</option><option>Male</option><option>Non-binary</option></select></label>
      <label>Blood type<select {...form.register('bloodType')}><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>AB+</option><option>AB-</option><option>O+</option><option>O-</option></select></label>
      <label>Phone<input type="tel" autoComplete="tel" placeholder="000-000-0001" {...form.register('phone')}/></label>
      <label>Email<input type="email" autoComplete="email" {...form.register('email')}/></label>
      <label>Street address<input {...form.register('address.street')}/></label>
      <label>City<input {...form.register('address.city')}/></label>
      <label>Country<input {...form.register('address.country')}/></label>
      <label>Wristband ID<input {...form.register('wristbandId')} maxLength={80}/></label>
      <label>Insurance provider<input {...form.register('insurance.provider')}/></label>
      <label>Policy number<input {...form.register('insurance.policyNumber')}/></label>
      <label>Coverage plan<input {...form.register('insurance.coverage')}/></label>
      <label>Coverage valid until<input type="date" {...form.register('insurance.validUntil')}/></label>
      <label>Emergency contact<input {...form.register('emergencyContact.name')}/></label>
      <label>Contact relation<input {...form.register('emergencyContact.relation')}/></label>
      <label>Contact phone<input type="tel" placeholder="000-000-5001" {...form.register('emergencyContact.phone')}/></label>
      <label className="form-wide">Chronic conditions (one per line)<textarea rows={3} defaultValue={patient?.chronicConditions?.join('\n') ?? ''} onChange={(event) => form.setValue('chronicConditions', event.target.value.split('\n').map((item) => item.trim()).filter(Boolean), { shouldValidate: true })}/></label>
      <label className="form-wide">Final diagnosis<input {...form.register('diagnosis')}/></label>
      <label className="form-wide">Chief complaint<textarea rows={2} {...form.register('chiefComplaint')}/></label>
      <label className="form-wide">Present health history<textarea rows={5} {...form.register('presentHealthHistory')}/></label>
      <label className="form-wide">Past medical history<textarea rows={3} {...form.register('medicalHistory')}/></label>
      <label className="form-wide">Surgical history<textarea rows={2} {...form.register('surgicalHistory')}/></label>
      <label className="form-wide">Family history<textarea rows={2} {...form.register('familyHistory')}/></label>
      <fieldset className="form-wide"><legend>Allergies</legend><div className="form-list">{allergies.fields.map((field, index) => <div className="form-row" key={field.id}><label>Substance<input {...form.register(`allergies.${index}.substance`)}/></label><label>Drug class<input {...form.register(`allergies.${index}.drugClass`)}/></label><label>Reaction<input {...form.register(`allergies.${index}.reaction`)}/></label><label>Severity<select {...form.register(`allergies.${index}.severity`)}><option>mild</option><option>moderate</option><option>severe</option><option>unknown</option></select></label><button type="button" className="button button-quiet" onClick={() => allergies.remove(index)}>Remove</button></div>)}</div><button type="button" className="button button-quiet" onClick={() => allergies.append({ substance: '', drugClass: '', reaction: '', severity: 'unknown' })}>Add allergy</button></fieldset>
      <fieldset className="form-wide"><legend>Medication orders</legend><div className="form-list">{medications.fields.map((field, index) => <div className="form-row" key={field.id}><label>Medication<input {...form.register(`medications.${index}.name`)}/></label><label>Dose<input {...form.register(`medications.${index}.dose`)}/></label><label>Frequency<input {...form.register(`medications.${index}.frequency`)}/></label><label>Route<select {...form.register(`medications.${index}.route`)}><option>PO</option><option>IV</option><option>IM</option><option>INH</option></select></label><button type="button" className="button button-quiet" onClick={() => medications.remove(index)}>Remove</button></div>)}</div><button type="button" className="button button-quiet" onClick={() => medications.append({ name: '', dose: '', frequency: '', route: 'PO' })}>Add medication</button></fieldset>
      {message && <p className="auth-error form-wide" role="alert">{message}</p>}
      <div className="form-actions"><button className="button button-primary" disabled={busy || !online} type="submit">{busy ? 'Saving…' : submitLabel}</button><button className="button button-quiet" type="button" onClick={() => router.back()}>Cancel</button></div>
    </form>
  )
}
