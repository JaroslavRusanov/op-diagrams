import { describe, expect, it } from 'vitest'
import { applyDeviceProperties, updateDeviceProperties } from './properties'
import { emptyDocument, parseDocument, type Device, type Document } from './model'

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

  it('rejects incompatible connected windings and round-trips valid edits', () => {
    const tr: Device = { ...base, kind: 'transformer', powerKva: null }
    const doc: Document = { ...emptyDocument(), schemaVersion: '1.4', devices: [
      tr, { ...base, id: 'low', kind: 'breaker', voltageKv: 0.4, normalPosition: 'open' },
    ], connections: [{ id: 'wire', from: { deviceId: 'one', portId: 'bottom' },
      to: { deviceId: 'low', portId: 'top' }, route: { mode: 'auto' } }] }
    const changed = applyDeviceProperties(tr, { name: '', powerKva: '', voltageKv: '110', secondaryVoltageKv: '10' })
    expect(() => updateDeviceProperties(doc, changed)).toThrow('отключите несовместимые линии')
    const withoutConnection = { ...doc, connections: [] }
    const updated = updateDeviceProperties(withoutConnection, changed)
    expect(updated.schemaVersion).toBe('1.5')
    expect(parseDocument(JSON.parse(JSON.stringify(updated)))).toEqual(updated)
    expect(() => applyDeviceProperties(tr, { name: '', secondaryVoltageKv: '35' })).toThrow()
  })
})
