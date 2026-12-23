import { z } from 'zod'
import { isValidWristband, normalizeWristband } from '@/lib/wristband'

export const allergySchema = z.object({
  substance: z.string().trim().min(1).max(100),
  drugClass: z.string().trim().max(100).default('Unspecified'),
  reaction: z.string().trim().min(1).max(160),
  severity: z.enum(['mild', 'moderate', 'severe', 'unknown']).default('unknown'),
})

export const medicationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  dose: z.string().trim().min(1).max(80),
  frequency: z.string().trim().min(1).max(120),
  route: z.string().trim().max(40).default('PO'),
})

function ageFromDob(dob: string, today = new Date()): number | null {
  const [year, month, day] = dob.split('-').map(Number)
  if (!year || !month || !day) return null
  const date = new Date(Date.UTC(year, month - 1, day))
  if (Number.isNaN(date.getTime())) return null
  let age = today.getUTCFullYear() - year
  if (today.getUTCMonth() + 1 < month || (today.getUTCMonth() + 1 === month && today.getUTCDate() < day)) age -= 1
  return age
}

export const patientInputSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    age: z.number().int().min(0).max(120),
    dob: z.string().date(),
    sex: z.enum(['Female', 'Male', 'Non-binary']),
    bloodType: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
    phone: z.string().trim().min(3).max(40),
    email: z.email().max(254),
    address: z.object({ street: z.string().trim().max(160).default(''), city: z.string().trim().min(1).max(100), country: z.string().trim().min(2).max(80) }),
    allergies: z.array(allergySchema).max(20).default([]),
    chronicConditions: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
    diagnosis: z.string().trim().max(300).default(''),
    chiefComplaint: z.string().trim().max(2000).default(''),
    presentHealthHistory: z.string().trim().max(8000).default(''),
    medicalHistory: z.string().trim().max(4000).default(''),
    surgicalHistory: z.string().trim().max(4000).default(''),
    familyHistory: z.string().trim().max(4000).default(''),
    medications: z.array(medicationSchema).max(30).default([]),
    insurance: z
      .object({ provider: z.string().trim().max(120).default(''), policyNumber: z.string().trim().max(120).default(''), coverage: z.string().trim().max(120).default(''), validUntil: z.string().trim().max(40).default('') })
      .default({ provider: '', policyNumber: '', coverage: '', validUntil: '' }),
    emergencyContact: z
      .object({ name: z.string().trim().max(120).default(''), relation: z.string().trim().max(80).default(''), phone: z.string().trim().max(40).default('') })
      .default({ name: '', relation: '', phone: '' }),
    wristbandId: z
      .string()
      .trim()
      .max(80)
      .optional()
      .refine((value) => !value || isValidWristband(value), { message: 'Use letters, numbers, and hyphens, for example WB-0001.' }),
  })
  .superRefine((value, ctx) => {
    const expected = ageFromDob(value.dob)
    if (expected === null) {
      ctx.addIssue({ code: 'custom', path: ['dob'], message: 'Enter a valid date of birth.' })
      return
    }
    if (Math.abs(expected - value.age) > 1) {
      ctx.addIssue({ code: 'custom', path: ['age'], message: `Age does not match the date of birth (expected ${expected}).` })
    }
  })

export type PatientInput = z.infer<typeof patientInputSchema>
export type PatientFormInput = z.input<typeof patientInputSchema>

export function normalizedWristband(value: string | undefined): string | undefined {
  return normalizeWristband(value)
}
