export const WRISTBAND_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,79}$/

/** Trims and uppercases a wristband. Accepts legacy numeric IDs such as 14315. */
export function normalizeWristband(value: string | null | undefined): string | undefined {
  const normalized = value?.trim().toUpperCase() ?? ''
  return normalized || undefined
}

export function isValidWristband(value: string): boolean {
  return WRISTBAND_PATTERN.test(normalizeWristband(value) ?? '')
}
