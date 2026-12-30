import { describe, expect, it } from 'vitest'
import { selectDevices } from '../../src/editor/marquee'
import type { Device } from '../../src/editor/model'

const devices: Device[] = [
  { id: 'bus', name: '', kind: 'busbar', voltageKv: 10, position: { x: 0, y: 0 }, length: 10, taps: [] },
  { id: 'switch', name: '', kind: 'breaker', voltageKv: 10, position: { x: 5, y: 5 }, normalPosition: 'open' },
  { id: 'tr', name: '', kind: 'transformer', voltageKv: 10, position: { x: 30, y: 0 } },
]

describe('marquee selection', () => {
  it('selects intersecting symbols from left to right', () => {
    expect(selectDevices(devices, { x: -1, y: -1 }, { x: 11, y: 10 })).toEqual(['bus', 'switch'])
    expect(selectDevices(devices, { x: -1, y: -1 }, { x: 11, y: 16 })).toEqual(['bus', 'switch'])
    expect(selectDevices(devices, { x: 20, y: 1 }, { x: 25, y: 5 })).toEqual(['tr'])
  })

  it('selects touching or intersecting symbols from right to left', () => {
    expect(selectDevices(devices, { x: 11, y: 10 }, { x: -1, y: -1 })).toEqual(['bus', 'switch'])
    expect(selectDevices(devices, { x: 25, y: 5 }, { x: 20, y: 1 })).toEqual(['tr'])
  })
})
