'use client'

import useSWR from 'swr'
import { patients as seedPatients, type Patient } from '@/lib/data/patients'

const fetcher = async (url: string): Promise<Patient[]> => {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  if (!response.ok) throw new Error('Patient records could not be refreshed.')
  return response.json()
}

export function usePatients() {
  const { data = [], error, isLoading, mutate } = useSWR<Patient[]>('/api/patients', fetcher, {
    fallbackData: [],
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })
  return { patients: [...seedPatients, ...data], error, isLoading, refresh: mutate }
}
