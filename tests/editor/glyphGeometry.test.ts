import { describe, expect, it } from 'vitest'
import { labelPosition } from '../../src/editor/glyphGeometry'
import type { Device } from '../../src/editor/model'

describe('device label positions', () => {
  const base = { id: 'one', name: '', position: { x: 10, y: 20 }, voltageKv: 10 as const }

  it('places the voltage transformer name beneath the symbol on its centre line', () => {
    const device: Device = { ...base, kind: 'voltageTransformer' }
    expect(labelPosition(device)).toEqual({ x: 100, y: 280 })
  })

  it('restores the current transformer name to the right of the symbol', () => {
    const device: Device = { ...base, kind: 'currentTransformer' }
    expect(labelPosition(device)).toEqual({ x: 127.25, y: 210.5 })
  })

  it('leaves other device labels in their previous positions', () => {
    expect(labelPosition({ ...base, kind: 'breaker', normalPosition: 'closed' })).toEqual({ x: 130, y: 255 })
    expect(labelPosition({ ...base, kind: 'transformer' })).toEqual({ x: 160, y: 305 })
  })
})
