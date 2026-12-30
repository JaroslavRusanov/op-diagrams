import { describe, expect, it } from 'vitest'
import { voltageColor, voltageColors, voltages } from '../../src/editor/voltage'

describe('voltage colors', () => {
  it('defines the current colors for every supported voltage', () => {
    expect(voltageColors).toEqual({
      110: '#0099FF',
      10: '#6600CC',
      6: '#006600',
      0.4: '#7F7F7F',
    })
    for (const voltage of voltages) expect(voltageColor(voltage)).toBe(voltageColors[voltage])
  })

  it('keeps unknown voltages distinct from supported classes', () => {
    expect(voltageColor(null)).toBe('#64748B')
    expect(voltageColor(35)).toBe('#64748B')
  })
})
