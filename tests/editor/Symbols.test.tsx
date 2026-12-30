import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThreeWindingTransformer, SplitWindingTransformer, DisconnectorClosed, DisconnectorOpen, CarriageRepair } from '../../src/editor/Symbols'
import * as S from '../../src/editor/Symbols'
import { getSymbol, symbols } from '../../src/editor/symbolCatalog'
import { paletteEntries } from '../../src/editor/palette'
import { voltageColors } from '../../src/editor/voltage'

describe('symbol catalogue', () => {
  it('contains 48 distinct, renderable entries', () => {
    expect(symbols).toHaveLength(48)
    expect(new Set(symbols.map(({ nameKey }) => nameKey)).size).toBe(48)
    expect(new Set(symbols.map(({ Component }) => Component)).size).toBe(48)
    for (const { Component } of symbols) {
      expect(renderToStaticMarkup(<svg><Component /></svg>)).toContain('<g')
    }
  })

  it('distinguishes transformer windings and switch positions', () => {
    const render = (element: React.ReactNode) => renderToStaticMarkup(<svg>{element}</svg>)
    expect(render(<ThreeWindingTransformer />)).toContain('M88 44H96')
    expect(render(<SplitWindingTransformer />)).toContain('M40 70V96 M60 70V96')
    expect(render(<DisconnectorClosed />)).toContain('M50 36V54')
    expect(render(<DisconnectorOpen />)).toContain('M39 45H61')
    expect(render(<CarriageRepair />)).toContain('x="32"')
  })

  it('uses shared voltage colors as symbol fallbacks', () => {
    const html = renderToStaticMarkup(<svg><S.TwoWindingTransformer /></svg>)
    expect(html).toContain(`var(--symbol-primary, ${voltageColors[10]})`)
    expect(html).toContain(`var(--symbol-secondary, ${voltageColors[0.4]})`)
  })

  it('maps every palette device to its intended symbol', () => {
    expect(paletteEntries.map(({ kind, symbol }) => [kind, getSymbol(symbol).nameKey])).toEqual([
      ['busbar', 'symbols.busbar'],
      ['breaker', 'symbols.breakerClosed'],
      ['carriage', 'symbols.carriageClosed'],
      ['disconnector', 'symbols.disconnectorClosed'],
      ['separator', 'symbols.separatorClosed'],
      ['earthingSwitch', 'symbols.earthingSwitchOpen'],
      ['transformer', 'symbols.twoWindingTransformer'],
      ['automaticBreaker', 'symbols.automaticBreakerClosed'],
      ['fuse', 'symbols.fuse'],
      ['surgeArrester', 'symbols.surgeArrester'],
      ['currentTransformer', 'symbols.currentTransformer'],
      ['voltageTransformer', 'symbols.voltageTransformer'],
      ['lineTermination', 'symbols.cableTermination'],
    ])
    expect(paletteEntries.map(({ symbol }) => getSymbol(symbol).Component)).toEqual([
      S.Busbar, S.BreakerClosed, S.CarriageClosed, S.DisconnectorClosed, S.SeparatorClosed,
      S.EarthingSwitchOpen, S.TwoWindingTransformer, S.AutomaticBreakerClosed, S.Fuse,
      S.SurgeArrester, S.CurrentTransformer, S.VoltageTransformer, S.CableTermination,
    ])
  })
})
