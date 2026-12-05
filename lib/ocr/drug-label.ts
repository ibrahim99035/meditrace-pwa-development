import { normalizeDrugName, resolveDrug } from '../drug-classes'
import type { MedicationOrder } from '../data/types'

export type DrugLabelMatch = 'match' | 'mismatch' | 'unknown'

type LabelOrder = Pick<MedicationOrder, 'drugName' | 'genericName'>

/**
 * Abbreviations that are common on medication labels but are not brand names.
 * These are expanded on both the order and the label before comparing.
 */
const LABEL_ALIASES: Record<string, string> = {
  ns: 'normal saline',
  kcl: 'potassium chloride',
  'sodium chloride': 'normal saline',
}

const UNIT_PATTERN =
  /(\d+(?:\.\d+)?)\s*(mg|mcg|g|kg|ml|l|iu|units?|tablets?|capsules?|vials?|ampoules?|suppositories?)\b/gi

/** Removes attached doses such as "500mg" and "1g" before matching. */
function cleanLabelText(value: string): string {
  return value.replace(UNIT_PATTERN, ' ').replace(/\s+/g, ' ').trim()
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function compact(value: string): string {
  return value.replace(/[^a-z0-9]/g, '')
}

function expandAliases(value: string): string {
  let expanded = value
  for (const [alias, replacement] of Object.entries(LABEL_ALIASES)) {
    if (alias.includes(' ')) {
      expanded = expanded.replace(new RegExp(`\\b${alias}\\b`, 'g'), replacement)
    } else {
      expanded = expanded
        .split(' ')
        .map((word) => (word === alias ? replacement : word))
        .join(' ')
    }
  }
  return expanded.replace(/\s+/g, ' ').trim()
}

function levenshtein(left: string, right: string): number {
  if (left === right) return 0
  if (!left.length) return right.length
  if (!right.length) return left.length

  let previous = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex]
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const substitution = previous[rightIndex - 1] + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1)
      current[rightIndex] = Math.min(
        previous[rightIndex] + 1,
        current[rightIndex - 1] + 1,
        substitution,
      )
    }
    previous = current
  }
  return previous[right.length]
}

/** Allows one OCR slip for medium words and two for longer drug names. */
function tolerance(length: number): number {
  if (length >= 9) return 2
  if (length >= 5) return 1
  return 0
}

function fuzzyIncludes(text: string, candidate: string): boolean {
  if (!text || !candidate) return false
  if (text.includes(candidate)) return true

  const compactText = compact(text)
  const compactCandidate = compact(candidate)
  if (compactCandidate.length >= 4 && compactText.includes(compactCandidate)) return true

  const textWords = text.split(' ')
  const candidateWords = candidate.split(' ')

  if (candidateWords.length === 1) {
    return textWords.some((word) => {
      const wordCompact = compact(word)
      return wordCompact.length >= 4 && levenshtein(wordCompact, compactCandidate) <= tolerance(compactCandidate.length)
    })
  }

  const windowSize = candidateWords.length
  for (let index = 0; index <= textWords.length - windowSize; index += 1) {
    const window = compact(textWords.slice(index, index + windowSize).join(' '))
    if (levenshtein(window, compactCandidate) <= tolerance(compactCandidate.length)) return true
  }
  return false
}

function candidatesFor(order: LabelOrder): string[] {
  const raw = [order.drugName, order.genericName].filter((name) => Boolean(name))
  const resolved = raw
    .map((name) => resolveDrug(name)?.normalized)
    .filter((name): name is string => Boolean(name))
  const normalized = raw.map((name) => normalizeDrugName(name))

  return [
    ...new Set(
      [...raw, ...resolved, ...normalized]
        .map((name) => expandAliases(normalizeText(name)))
        .filter((name) => name.length >= 3),
    ),
  ]
}

/**
 * Compares OCR text with the selected order. This is intentionally a
 * warning-level check: a mismatch never blocks administration on its own.
 */
export function matchDrugLabel(text: string, order: LabelOrder): DrugLabelMatch {
  const cleaned = cleanLabelText(text)
  const rawLabel = expandAliases(normalizeText(cleaned))
  const aliasLabel = expandAliases(normalizeDrugName(cleaned))
  const labelVariants = [...new Set([rawLabel, aliasLabel].filter((value) => value.length > 0))]

  if (labelVariants.length === 0) return 'unknown'

  const candidates = candidatesFor(order)
  if (candidates.length === 0) return 'unknown'

  return candidates.some((candidate) =>
    labelVariants.some((label) => fuzzyIncludes(label, candidate)),
  )
    ? 'match'
    : 'mismatch'
}
