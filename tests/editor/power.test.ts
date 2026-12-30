import { describe, expect, it } from 'vitest'
import { formatTransformerPower } from '../../src/editor/power'

describe('transformer power labels', () => {
  it('uses кВА below 1 МВА and МВА otherwise', () => {
    expect(formatTransformerPower(null)).toBe('')
    expect(formatTransformerPower(630)).toBe('630 кВА')
    expect(formatTransformerPower(1000)).toBe('1 МВА')
    expect(formatTransformerPower(1250)).toBe('1,25 МВА')
  })

  it('keeps fractional precision below and above 1 МВА', () => {
    expect(formatTransformerPower(630.1234)).toBe('630,1234 кВА')
    expect(formatTransformerPower(999.9999)).toBe('999,9999 кВА')
    expect(formatTransformerPower(1000.1)).toBe('1,0001 МВА')
  })
})
