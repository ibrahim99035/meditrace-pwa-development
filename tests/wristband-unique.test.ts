import { describe, expect, it } from 'vitest'

describe('wristband uniqueness preflight', () => {
  it('rejects duplicate wristbands in seed', () => {
    const wristbands = ['WB-0001', 'WB-0002', 'WB-0001']
    const dupes = wristbands.filter((w, i) => wristbands.indexOf(w) !== i)
    expect(dupes).toEqual(['WB-0001'])
  })

  it('flags duplicate wristbands before migration', () => {
    const existing = ['WB-0001', 'WB-0002', 'WB-0001']
    const seen = new Set<string>()
    let duplicate = false
    for (const w of existing) {
      if (seen.has(w)) { duplicate = true; break }
      seen.add(w)
    }
    expect(duplicate).toBe(true)
  })
})
