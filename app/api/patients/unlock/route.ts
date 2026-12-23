import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handleApiError } from '@/lib/api-errors'
import { getPatientByWristbandOrId } from '@/lib/patients'
import { requireApiSession } from '@/lib/server-auth'
import { isValidScanPassword } from '@/lib/scan-password'
import { toPatientSummary } from '@/lib/data/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const unlockSchema = z.object({
  code: z.string().trim().min(1).max(120),
  password: z.string().trim().min(1).max(20),
})

export async function POST(request: Request) {
  try {
    await requireApiSession()
    const input = unlockSchema.parse(await request.json())
    if (!isValidScanPassword(input.password)) {
      return NextResponse.json({ error: 'Enter the 6-digit scan password.' }, { status: 400 })
    }

    const patient = await getPatientByWristbandOrId(input.code)
    if (!patient) {
      return NextResponse.json({ error: 'No patient matched that code.' }, { status: 404 })
    }

    if (patient.scanPassword !== input.password.trim()) {
      return NextResponse.json({ error: 'Incorrect scan password. Check the patient password and try again.' }, { status: 401 })
    }

    return NextResponse.json(
      { patient: toPatientSummary(patient) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  } catch (error) {
    return handleApiError(error)
  }
}
