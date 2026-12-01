import type { DemoScenario } from './types'

/**
 * Deterministic demo cases. The seed generator creates an order for each
 * orderId below, so these IDs stay stable across regenerated snapshots.
 */
export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'correct-match',
    label: 'Correct patient, safe drug',
    description: 'Wristband WB-0001 matches an Amlodipine order for the same patient.',
    wristbandId: 'WB-0001',
    orderId: 'ORD-DEMO-OK',
    expected: 'ok',
  },
  {
    id: 'wrong-patient',
    label: 'Wrong patient',
    description: 'WB-0025 is scanned, but the selected Amoxicillin order belongs to WB-0026.',
    wristbandId: 'WB-0025',
    orderId: 'ORD-DEMO-WRONG',
    expected: 'WRONG_PATIENT',
  },
  {
    id: 'penicillin-amoxicillin',
    label: 'Penicillin allergy vs Amoxicillin',
    description: 'WB-0027 has a documented Penicillin allergy and the order is Amoxicillin.',
    wristbandId: 'WB-0027',
    orderId: 'ORD-DEMO-PCN',
    expected: 'ALLERGY_CLASS',
  },
  {
    id: 'unknown-drug',
    label: 'Unknown drug',
    description: 'WB-0028 receives a drug that is not in the class map. The verifier must not show green.',
    wristbandId: 'WB-0028',
    orderId: 'ORD-DEMO-UNKNOWN',
    expected: 'UNKNOWN_DRUG',
  },
  {
    id: 'no-allergy-data',
    label: 'No allergy data',
    description: 'WB-0029 has no documented allergies. The verifier asks for review instead of assuming safety.',
    wristbandId: 'WB-0029',
    orderId: 'ORD-DEMO-NODATA',
    expected: 'NO_ALLERGY_DATA',
  },
]

export const DEMO_WRISTBANDS = new Set(DEMO_SCENARIOS.map((scenario) => scenario.wristbandId))
