import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import SymbolPalette from './SymbolPalette'
import { isPaletteSelection, paletteSections } from '../editor/palette'

describe('voltage palette', () => {
  it('offers the requested equipment for each class', () => {
    const kinds = (voltage: keyof typeof paletteSections) => paletteSections[voltage].map(item => item.kind)
    for (const voltage of [110, 10, 6] as const) {
      expect(kinds(voltage)).toEqual(expect.arrayContaining(['busbar', 'breaker', 'disconnector', 'separator', 'earthingSwitch']))
    }
    expect(kinds(110)).not.toContain('transformer')
    expect(kinds(10)).toContain('transformer')
    expect(kinds(6)).toContain('transformer')
    expect(kinds(0.4)).toEqual(['busbar', 'automaticBreaker', 'disconnector'])
  })

  it('validates dragged equipment and renders four accessible selectors', () => {
    expect(isPaletteSelection({ kind: 'breaker', voltageKv: 110 })).toBe(true)
    expect(isPaletteSelection({ kind: 'transformer', voltageKv: 6 })).toBe(true)
    expect(isPaletteSelection({ kind: 'transformer', voltageKv: 110 })).toBe(false)
    expect(isPaletteSelection({ kind: 'breaker', voltageKv: 0.4 })).toBe(false)
    expect(isPaletteSelection({ kind: 'busbar', voltageKv: 35 })).toBe(false)
    const html = renderToStaticMarkup(<SymbolPalette onAdd={() => {}} />)
    for (const label of ['110 кВ', '10 кВ', '6 кВ', '0,4 кВ']) expect(html).toContain(label)
    expect(html).toContain('--symbol-primary:#0099FF')
  })
})
