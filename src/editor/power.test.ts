import { describe, expect, it } from 'vitest'
import { formatTransformerPower } from './power'

describe('transformer power labels', () => {
  it('uses кВА below 1 МВА and МВА otherwise', () => {
    expect(formatTransformerPower(null)).toBe('')
    expect(formatTransformerPower(630)).toBe('630 кВА')
    expect(formatTransformerPower(1000)).toBe('1 МВА')
    expect(formatTransformerPower(1250)).toBe('1,25 МВА')
  })
})
