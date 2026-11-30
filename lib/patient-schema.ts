import { z } from 'zod'

const allergySchema = z.object({ name: z.string().trim().min(1).max(100), drugClass: z.string().trim().max(100).default('Unspecified') })
const medicationSchema = z.object({ name: z.string().trim().min(1).max(120), dose: z.string().trim().min(1).max(80), frequency: z.string().trim().min(1).max(120) })

export const patientInputSchema = z.object({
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
  medications: z.array(medicationSchema).max(30).default([]),
  insurance: z.object({ provider: z.string().trim().max(120).default(''), policyNumber: z.string().trim().max(120).default(''), coverage: z.string().trim().max(120).default(''), validUntil: z.string().trim().max(40).default('') }).default({ provider: '', policyNumber: '', coverage: '', validUntil: '' }),
  emergencyContact: z.object({ name: z.string().trim().max(120).default(''), relation: z.string().trim().max(80).default(''), phone: z.string().trim().max(40).default('') }).default({ name: '', relation: '', phone: '' }),
  wristbandId: z.string().trim().max(80).optional(),
})

export type PatientInput = z.infer<typeof patientInputSchema>
export type PatientFormInput = z.input<typeof patientInputSchema>
