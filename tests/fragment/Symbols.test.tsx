import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThreeWindingTransformer, SplitWindingTransformer, DisconnectorClosed, DisconnectorOpen, CarriageRepair } from '../../src/fragment/Symbols'
import { symbols } from '../../src/fragment/symbolCatalog'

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
})
