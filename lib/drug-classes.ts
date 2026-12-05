export type ResolvedDrug = {
  name: string
  normalized: string
  drugClass: string
}

/**
 * A deliberately conservative class map. Any drug that is not listed is
 * treated as UNKNOWN_DRUG by the verifier rather than being assumed safe.
 */
export const DRUG_CLASS_MAP: Record<string, string> = {
  amoxicillin: 'Penicillins',
  'amoxicillin clavulanate': 'Penicillins',
  ampicillin: 'Penicillins',
  'penicillin g': 'Penicillins',
  'penicillin v': 'Penicillins',
  piperacillin: 'Penicillins',
  'piperacillin tazobactam': 'Penicillins',
  cephalexin: 'Cephalosporins',
  cefazolin: 'Cephalosporins',
  ceftriaxone: 'Cephalosporins',
  cefuroxime: 'Cephalosporins',
  cefepime: 'Cephalosporins',
  meropenem: 'Carbapenems',
  imipenem: 'Carbapenems',
  ertapenem: 'Carbapenems',
  azithromycin: 'Macrolides',
  clarithromycin: 'Macrolides',
  erythromycin: 'Macrolides',
  ciprofloxacin: 'Fluoroquinolones',
  levofloxacin: 'Fluoroquinolones',
  moxifloxacin: 'Fluoroquinolones',
  doxycycline: 'Tetracyclines',
  tetracycline: 'Tetracyclines',
  minocycline: 'Tetracyclines',
  metronidazole: 'Nitroimidazoles',
  'sulfamethoxazole trimethoprim': 'Sulfonamides',
  'trimethoprim sulfamethoxazole': 'Sulfonamides',
  sulfasalazine: 'Sulfonamides',
  vancomycin: 'Glycopeptides',
  gentamicin: 'Aminoglycosides',
  tobramycin: 'Aminoglycosides',
  clindamycin: 'Lincosamides',
  linezolid: 'Oxazolidinones',
  nitrofurantoin: 'Nitrofurans',
  amlodipine: 'Calcium channel blockers',
  lisinopril: 'ACE inhibitors',
  ramipril: 'ACE inhibitors',
  losartan: 'Angiotensin receptor blockers',
  metoprolol: 'Beta blockers',
  atenolol: 'Beta blockers',
  furosemide: 'Loop diuretics',
  hydrochlorothiazide: 'Thiazide diuretics',
  atorvastatin: 'Statins',
  simvastatin: 'Statins',
  rosuvastatin: 'Statins',
  metformin: 'Biguanides',
  glipizide: 'Sulfonylureas',
  insulin: 'Insulins',
  levothyroxine: 'Thyroid hormones',
  omeprazole: 'Proton pump inhibitors',
  pantoprazole: 'Proton pump inhibitors',
  albuterol: 'Beta-2 agonists',
  salbutamol: 'Beta-2 agonists',
  cetirizine: 'Antihistamines',
  loratadine: 'Antihistamines',
  diphenhydramine: 'Antihistamines',
  acetaminophen: 'Analgesics',
  paracetamol: 'Analgesics',
  ibuprofen: 'NSAIDs',
  naproxen: 'NSAIDs',
  aspirin: 'Salicylates',
  morphine: 'Opioids',
  oxycodone: 'Opioids',
  tramadol: 'Opioids',
  ondansetron: 'Antiemetics',
  warfarin: 'Anticoagulants',
  apixaban: 'Anticoagulants',
  rivaroxaban: 'Anticoagulants',
  enoxaparin: 'Anticoagulants',
  heparin: 'Anticoagulants',
  clopidogrel: 'Antiplatelet agents',
  diclofenac: 'NSAIDs',
  esomeprazole: 'Proton pump inhibitors',
  bisoprolol: 'Beta blockers',
  methyldopa: 'Alpha-2 agonists',
  penicillin: 'Penicillins',
  cefotaxime: 'Cephalosporins',
  cefotax: 'Cephalosporins',
  ranitidine: 'H2 blockers',
  ipratropium: 'Bronchodilators',
  budesonide: 'Corticosteroids',
  hydrocortisone: 'Corticosteroids',
  spironolactone: 'Potassium-sparing diuretics',
  'normal saline': 'IV fluids',
  ns: 'IV fluids',
  'sodium chloride': 'IV fluids',
  ringer: 'IV fluids',
  glucose: 'IV fluids',
  dextrose: 'IV fluids',
  'potassium chloride': 'Electrolytes',
  kcl: 'Electrolytes',
  'actrapid insulin': 'Insulins',
  'regular insulin': 'Insulins',
  'soluble insulin': 'Insulins',
  'insulin infusion': 'Insulins',
  cerebrolysin: 'Neurotrophic agents',
}

/**
 * Cross-reactivity is intentionally coarse. "possible" generates a warning
 * that requires a human decision; it is never treated as safe.
 */
export const CROSS_REACTIVITY: Record<string, Array<{ drugClass: string; likelihood: 'possible' }>> = {
  Penicillins: [
    { drugClass: 'Cephalosporins', likelihood: 'possible' },
    { drugClass: 'Carbapenems', likelihood: 'possible' },
  ],
  Cephalosporins: [{ drugClass: 'Penicillins', likelihood: 'possible' }],
  Sulfonamides: [{ drugClass: 'Sulfonylureas', likelihood: 'possible' }],
  NSAIDs: [{ drugClass: 'Salicylates', likelihood: 'possible' }],
}

const DOSE_WORDS = new Set([
  'mg', 'mcg', 'g', 'ml', 'unit', 'units', 'iu', 'tablet', 'tablets', 'capsule', 'capsules',
  'inhaler', 'injection', 'oral', 'once', 'twice', 'daily', 'as', 'needed', 'morning', 'night',
])

/**
 * Local market brand names mapped to the generic the verifier understands.
 * Without this, a brand-name order is reported as UNKNOWN_DRUG.
 */
const BRAND_ALIASES: Record<string, string> = {
  clexane: 'enoxaparin',
  controloc: 'pantoprazole',
  ator: 'atorvastatin',
  lipitor: 'atorvastatin',
  crestor: 'rosuvastatin',
  danset: 'ondansetron',
  zofran: 'ondansetron',
  plavix: 'clopidogrel',
  unictam: 'amoxicillin clavulanate',
  augmentin: 'amoxicillin clavulanate',
  amoxil: 'amoxicillin',
  norvasc: 'amlodipine',
  concor: 'bisoprolol',
  lasix: 'furosemide',
  flagyl: 'metronidazole',
  rocephin: 'ceftriaxone',
  zithromax: 'azithromycin',
  voltaren: 'diclofenac',
  panadol: 'paracetamol',
  brufen: 'ibuprofen',
  nexium: 'esomeprazole',
  aldomet: 'methyldopa',
  insulatard: 'insulin',
  mixtard: 'insulin',
  perfalgan: 'paracetamol',
  protofix: 'pantoprazole',
  cefotax: 'cefotaxime',
  zantac: 'ranitidine',
  atrovent: 'ipratropium',
  pulmicort: 'budesonide',
  aldactone: 'spironolactone',
  actrapid: 'insulin',
}

export function normalizeDrugName(value: string): string {
  const normalized = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter((word) => !DOSE_WORDS.has(word) && !/^\d+$/.test(word))
    .join(' ')
    .trim()
  return BRAND_ALIASES[normalized] ?? normalized
}

/** Resolves "Amoxicillin 500 mg" to the Amoxicillin class entry. */
export function resolveDrug(name: string): ResolvedDrug | null {
  const normalized = normalizeDrugName(name)
  if (!normalized) return null

  const direct = DRUG_CLASS_MAP[normalized]
  if (direct) return { name, normalized, drugClass: direct }

  const words = normalized.split(' ').filter((word) => !DOSE_WORDS.has(word) && !/^\d+$/.test(word))
  if (words.includes('insulin')) return { name, normalized: 'insulin', drugClass: 'Insulins' }

  for (let length = Math.min(4, words.length); length > 0; length -= 1) {
    const candidate = words.slice(0, length).join(' ')
    const resolvedName = BRAND_ALIASES[candidate] ?? candidate
    const drugClass = DRUG_CLASS_MAP[resolvedName]
    if (drugClass) return { name, normalized: resolvedName, drugClass }
  }

  return null
}

export function isSameDrugClass(left: string | undefined, right: string | undefined): boolean {
  if (!left || !right) return false
  return left.trim().toLowerCase() === right.trim().toLowerCase()
}
