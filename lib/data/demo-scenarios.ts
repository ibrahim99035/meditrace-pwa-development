import { scanPasswordForNumber } from '../scan-password'
import type { DemoScenario } from './types'

/**
 * Deterministic demo cases wired to the graduation-project patients.
 * Order IDs follow the seed generator: ORD-<case>-<medication>.
 */
export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'correct-match',
    label: 'Correct patient, safe drug',
    description: 'Wristband 62591 (Omar Ahmed) matches his Paracetamol order.',
    wristbandId: '62591',
    orderId: 'ORD-05-01',
    expected: 'ok',
    scanPassword: scanPasswordForNumber(5),
  },
  {
    id: 'wrong-patient',
    label: 'Wrong patient',
    description: 'Wristband 41276 (Hassan Mahmoud) is scanned, but the selected Cefazolin order belongs to Omar Ahmed.',
    wristbandId: '41276',
    orderId: 'ORD-05-02',
    expected: 'WRONG_PATIENT',
    scanPassword: scanPasswordForNumber(1),
  },
  {
    id: 'penicillin-cefazolin',
    label: 'Penicillin allergy vs Cefazolin',
    description: 'Wristband 62591 (Omar Ahmed) has a documented Penicillin allergy and the order is Cefazolin.',
    wristbandId: '62591',
    orderId: 'ORD-05-02',
    expected: 'ALLERGY_CROSS',
    scanPassword: scanPasswordForNumber(5),
  },
  {
    id: 'unknown-drug',
    label: 'Unknown drug',
    description: 'Wristband 3725 (Saeed Salim) receives Kidimin, which is not in the class map. The verifier must not show green.',
    wristbandId: '3725',
    orderId: 'ORD-08-05',
    expected: 'UNKNOWN_DRUG',
    scanPassword: scanPasswordForNumber(8),
  },
]

export const DEMO_WRISTBANDS = new Set(DEMO_SCENARIOS.map((scenario) => scenario.wristbandId))
