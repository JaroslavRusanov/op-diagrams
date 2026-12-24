import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import SymbolPalette from './SymbolPalette'
import { isPaletteSelection, paletteEntries } from '../editor/palette'

describe('voltage palette', () => {
  it('offers the requested equipment for each class', () => {
    expect(paletteEntries.map(item => item.kind)).toEqual(expect.arrayContaining(
      ['busbar', 'breaker', 'carriage', 'disconnector', 'separator', 'earthingSwitch', 'transformer', 'automaticBreaker']))
  })

  it('validates dragged equipment and renders four accessible selectors', () => {
    expect(isPaletteSelection({ kind: 'breaker', voltageKv: 110 })).toBe(true)
    expect(isPaletteSelection({ kind: 'transformer', voltageKv: 6 })).toBe(true)
    expect(isPaletteSelection({ kind: 'transformer', voltageKv: 110 })).toBe(true)
    expect(isPaletteSelection({ kind: 'breaker', voltageKv: 0.4 })).toBe(true)
    expect(isPaletteSelection({ kind: 'busbar', voltageKv: 35 })).toBe(false)
    const html = renderToStaticMarkup(<SymbolPalette onAdd={() => {}} />)
    for (const label of ['110 кВ', '10 кВ', '6 кВ', '0,4 кВ']) expect(html).toContain(label)
    expect(html).toContain('--symbol-primary:#0099FF')
    expect(html).toContain('Тележка в рабочем положении, выключатель включён')
    expect(html).not.toContain('Тележка в ремонтном положении')
    expect(html).not.toContain('Тележка в контрольном положении')
  })
})
