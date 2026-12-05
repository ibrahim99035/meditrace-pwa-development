import { describe, expect, it } from 'vitest'
import { matchDrugLabel } from '../lib/ocr/drug-label'

const cefazolin = { drugName: 'Cefazolin', genericName: 'cefazolin' }

describe('matchDrugLabel', () => {
  it('matches a printed generic label with a dose', () => {
    expect(matchDrugLabel('Cefazolin 1 g vial', cefazolin)).toBe('match')
  })

  it('matches a brand label to a generic order', () => {
    expect(matchDrugLabel('PANADOL 500MG', { drugName: 'Paracetamol', genericName: 'paracetamol' })).toBe('match')
  })

  it('matches a generic label to a brand order', () => {
    expect(matchDrugLabel('Paracetamol 500 mg', { drugName: 'Panadol', genericName: 'panadol' })).toBe('match')
  })

  it('matches a brand label to a generic order through the alias map', () => {
    expect(matchDrugLabel('Cefotax 1 g', { drugName: 'Cefotaxime', genericName: 'cefotaxime' })).toBe('match')
  })

  it('tolerates a small OCR error in the drug name', () => {
    expect(matchDrugLabel('Cefazolim 1 g', cefazolin)).toBe('match')
  })

  it('flags a different drug', () => {
    expect(matchDrugLabel('Paracetamol 500 mg', cefazolin)).toBe('mismatch')
  })

  it('flags a same-class but different drug', () => {
    expect(matchDrugLabel('Cephalexin 500 mg', cefazolin)).toBe('mismatch')
  })

  it('flags label text that contains no drug name', () => {
    expect(matchDrugLabel('Store below 25 C', cefazolin)).toBe('mismatch')
  })

  it('returns unknown for empty OCR text', () => {
    expect(matchDrugLabel('', cefazolin)).toBe('unknown')
  })

  it('expands common IV abbreviations', () => {
    expect(matchDrugLabel('Normal Saline 0.9%', { drugName: 'NS', genericName: 'ns' })).toBe('match')
    expect(matchDrugLabel('Sodium Chloride 0.9%', { drugName: 'NS', genericName: 'ns' })).toBe('match')
    expect(matchDrugLabel('KCl 20 mEq', { drugName: 'Potassium Chloride', genericName: 'potassium chloride' })).toBe('match')
  })

  it('keeps an unknown drug exact', () => {
    expect(matchDrugLabel('Kidimin 100 mg', { drugName: 'Kidimin', genericName: 'kidimin' })).toBe('match')
    expect(matchDrugLabel('Paracetamol 500 mg', { drugName: 'Kidimin', genericName: 'kidimin' })).toBe('mismatch')
  })
})
