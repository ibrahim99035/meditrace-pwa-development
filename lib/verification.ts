import { CROSS_REACTIVITY, isSameDrugClass, normalizeDrugName, resolveDrug } from './drug-classes'
import type { Allergy, MedicationOrder, Patient } from './data/types'

export type AlertCode =
  | 'WRONG_PATIENT'
  | 'ALLERGY_DIRECT'
  | 'ALLERGY_CLASS'
  | 'ALLERGY_CROSS'
  | 'UNKNOWN_DRUG'
  | 'NO_ALLERGY_DATA'
  | 'ORDER_NOT_PENDING'

export type VerificationStatus = 'ok' | 'warning' | 'blocked'

export type VerificationResult = {
  status: VerificationStatus
  alerts: AlertCode[]
  drugClass: string | null
  canOverride: boolean
  requiresOverrideReason: boolean
  summary: string
}

export const RIGHTS_KEYS = [
  'rightPatient',
  'rightDrug',
  'rightDose',
  'rightRoute',
  'rightTime',
  'rightDocumentation',
] as const

export type RightsKey = (typeof RIGHTS_KEYS)[number]
export type Rights = Record<RightsKey, boolean>

export const EMPTY_RIGHTS: Rights = {
  rightPatient: false,
  rightDrug: false,
  rightDose: false,
  rightRoute: false,
  rightTime: false,
  rightDocumentation: false,
}

const ALLERGY_ALERTS: AlertCode[] = ['ALLERGY_DIRECT', 'ALLERGY_CLASS', 'ALLERGY_CROSS']
const HARD_BLOCKERS: AlertCode[] = ['WRONG_PATIENT', 'ORDER_NOT_PENDING']

function normalizeAllergySubstance(value: string) {
  return normalizeDrugName(value)
    .replace(/\b(allergy|allergic|reaction|to)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function sameSubstance(allergy: Allergy, drugName: string) {
  const allergyName = normalizeAllergySubstance(allergy.substance)
  const normalizedDrug = normalizeDrugName(drugName)
  if (!allergyName || !normalizedDrug) return false
  if (allergyName === normalizedDrug) return true
  const drugWords = new Set(normalizedDrug.split(' '))
  return allergyName.split(' ').every((word) => word.length > 2 && drugWords.has(word))
}

/**
 * Returns every alert for this patient/order pair. Empty means a clean match.
 * The function is pure: callers must not trust a client-side result.
 */
export function checkPatientMatch(patient: Pick<Patient, 'id'>, order: Pick<MedicationOrder, 'patientId'>): AlertCode[] {
  return patient.id !== order.patientId ? ['WRONG_PATIENT'] : []
}

export function checkAllergies(
  patient: { allergies?: Allergy[] | null; allergiesDocumented?: boolean },
  drugName: string,
): { alerts: AlertCode[]; drugClass: string | null } {
  const drug = resolveDrug(drugName)
  if (!drug) return { alerts: ['UNKNOWN_DRUG'], drugClass: null }

  const allergies = patient.allergies
  if (patient.allergiesDocumented === false || allergies === undefined || allergies === null) {
    return { alerts: ['NO_ALLERGY_DATA'], drugClass: drug.drugClass }
  }
  if (allergies.length === 0) return { alerts: [], drugClass: drug.drugClass }

  const alerts = new Set<AlertCode>()

  for (const allergy of allergies) {
    if (sameSubstance(allergy, drugName)) alerts.add('ALLERGY_DIRECT')
    if (isSameDrugClass(allergy.drugClass, drug.drugClass)) alerts.add('ALLERGY_CLASS')

    const crossReactive = CROSS_REACTIVITY[allergy.drugClass] ?? []
    if (crossReactive.some((entry) => isSameDrugClass(entry.drugClass, drug.drugClass))) alerts.add('ALLERGY_CROSS')
  }

  return { alerts: [...alerts], drugClass: drug.drugClass }
}

export function verifyAdministration({ scannedPatient, order }: { scannedPatient: Omit<Patient, 'allergies'> & { allergies?: Allergy[] | null }; order: MedicationOrder }): VerificationResult {
  const alerts = new Set<AlertCode>()

  for (const alert of checkPatientMatch(scannedPatient, order)) alerts.add(alert)

  if (order.status !== 'pending') alerts.add('ORDER_NOT_PENDING')

  const allergyResult = checkAllergies(scannedPatient, order.drugName)
  for (const alert of allergyResult.alerts) alerts.add(alert)

  const alertList = [...alerts]
  const hasHardBlocker = alertList.some((alert) => HARD_BLOCKERS.includes(alert))
  const hasAllergyAlert = alertList.some((alert) => ALLERGY_ALERTS.includes(alert))
  const hasReviewAlert = alertList.some((alert) => alert === 'UNKNOWN_DRUG' || alert === 'NO_ALLERGY_DATA')

  const status: VerificationStatus = hasHardBlocker || hasAllergyAlert ? 'blocked' : hasReviewAlert ? 'warning' : 'ok'

  return {
    status,
    alerts: alertList,
    drugClass: allergyResult.drugClass,
    canOverride: !hasHardBlocker,
    requiresOverrideReason: !hasHardBlocker && (hasAllergyAlert || hasReviewAlert),
    summary:
      status === 'ok'
        ? 'Patient and order match. Complete the six rights before administration.'
        : status === 'blocked'
          ? 'Stop. Resolve the blocking alert before administration.'
          : 'Review required. This is not a green light.',
  }
}

export function allRightsConfirmed(rights: Partial<Rights> | null | undefined): boolean {
  if (!rights) return false
  return RIGHTS_KEYS.every((key) => rights[key] === true)
}
