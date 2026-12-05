'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2, AlertTriangle } from 'lucide-react'

type DeletePatientButtonProps = {
  id: string
}

export function DeletePatientButton({ id }: DeletePatientButtonProps) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState('')

  const handleDelete = async () => {
    setMessage('')
    if (!window.confirm('Are you sure you want to delete this patient record? This cannot be undone.')) return
    setConfirming(true)
    try {
      const response = await fetch(`/api/patients/${id}`, { method: 'DELETE', cache: 'no-store' })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.error || 'The patient could not be deleted.')
      window.dispatchEvent(new CustomEvent('meditrace:patient-deleted', { detail: { id } }))
      router.push('/patients')
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The patient could not be deleted.')
    } finally {
      setConfirming(false)
    }
  }

  return (
    <div className="delete-patient-button" aria-live="polite">
      {message && <p className="auth-error" role="alert">{message}</p>}
      {!confirming ? (
        <button className="button button-quiet delete-button" type="button" onClick={handleDelete} aria-label="Delete patient">
          <AlertTriangle size={14} /> Delete record
        </button>
      ) : (
        <button className="button button-quiet delete-button" type="button" disabled>
          <Trash2 size={14} /> Deleting…
        </button>
      )}
    </div>
  )
}
