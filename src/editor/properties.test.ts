import { describe, expect, it } from 'vitest'
import { applyDeviceProperties } from './properties'
import type { Device } from './model'

const base = { id: 'one', name: '', position: { x: 0, y: 0 }, voltageKv: 10 as const }

describe('device properties', () => {
  it('updates names and normal positions without changing other properties', () => {
    const breaker: Device = { ...base, kind: 'breaker', normalPosition: 'closed' }
    expect(applyDeviceProperties(breaker, { name: 'QF1', normalPosition: 'open' }))
      .toEqual({ ...breaker, name: 'QF1', normalPosition: 'open' })
    const bus: Device = { ...base, kind: 'busbar', length: 10, taps: [] }
    expect(applyDeviceProperties(bus, { name: 'Шина' })).toEqual({ ...bus, name: 'Шина' })
    expect(() => applyDeviceProperties(breaker, { name: 'x'.repeat(201), normalPosition: 'open' })).toThrow()
    expect(() => applyDeviceProperties(breaker, { name: '', normalPosition: 'invalid' })).toThrow()
  })

  it('keeps carriage interlocks and validates transformer power', () => {
    const carriage: Device = { ...base, kind: 'carriage', normalPosition: 'open', carriagePosition: 'repair' }
    expect(() => applyDeviceProperties(carriage, { name: '', normalPosition: 'closed' })).toThrow()
    const transformer: Device = { ...base, kind: 'transformer' }
    expect(applyDeviceProperties(transformer, { name: 'Т1', powerKva: '400' }))
      .toEqual({ ...transformer, name: 'Т1', powerKva: 400 })
    expect(applyDeviceProperties(transformer, { name: '', powerKva: '' }))
      .toEqual({ ...transformer, powerKva: null })
    for (const powerKva of ['0', '-1', 'Infinity', 'abc']) {
      expect(() => applyDeviceProperties(transformer, { name: '', powerKva })).toThrow()
    }
  })
})
