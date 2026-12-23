/** QR links route through /scan so every scan asks for the patient's PIN. */
export function patientQrUrl(origin: string, patientId: string): string {
  return `${origin.replace(/\/+$/, '')}/scan?code=${encodeURIComponent(patientId)}`
}
