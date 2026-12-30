import { describe, expect, it } from 'vitest'
import { applyDeviceProperties, updateDeviceProperties, updateDeviceVoltage } from '../../src/editor/properties'
import { emptyDocument, parseDocument, type Device, type Document } from '../../src/editor/model'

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

  it('updates voltage for every device and upgrades legacy schemas', () => {
    const devices: Device[] = [
      { ...base, kind: 'busbar', length: 10, taps: [] },
      { ...base, kind: 'breaker', normalPosition: 'closed' },
      { ...base, kind: 'lineTermination', lineType: 'cable' },
      { ...base, kind: 'currentTransformer' },
    ]
    for (const device of devices) {
      const version = device.kind === 'lineTermination' || device.kind === 'currentTransformer' ? '1.6' : '1.0'
      const doc: Document = { ...emptyDocument(), schemaVersion: version, devices: [device] }
      const result = updateDeviceVoltage(doc, device.id, 'voltageKv', '110')
      expect(result.devices[0].voltageKv).toBe(110)
      expect(result.schemaVersion).toBe(version === '1.0' ? '1.2' : version)
      expect(parseDocument(result)).toEqual(result)
    }
    expect(() => updateDeviceVoltage(emptyDocument(), 'missing', 'voltageKv', '110')).toThrow()
    expect(() => updateDeviceVoltage({ ...emptyDocument(), devices: [devices[1]] }, 'one', 'voltageKv', '35')).toThrow()
    expect(() => updateDeviceVoltage({ ...emptyDocument(), devices: [devices[1]] }, 'one', 'secondaryVoltageKv', '10')).toThrow()
  })

  it('preserves connections when rejecting an incompatible voltage change', () => {
    const doc: Document = { ...emptyDocument(), devices: [
      { ...base, kind: 'breaker', normalPosition: 'closed' },
      { ...base, id: 'other', kind: 'breaker', normalPosition: 'open' },
    ], connections: [{ id: 'wire', from: { deviceId: 'one', portId: 'bottom' },
      to: { deviceId: 'other', portId: 'top' }, route: { mode: 'auto' } }] }
    expect(() => updateDeviceVoltage(doc, 'one', 'voltageKv', '110')).toThrow('отключите несовместимые линии')
    expect(doc.devices[0].voltageKv).toBe(10)
    expect(doc.connections).toHaveLength(1)
  })

  it('updates transformer windings independently', () => {
    const doc: Document = { ...emptyDocument(), schemaVersion: '1.4',
      devices: [{ ...base, kind: 'transformer', powerKva: null }], connections: [] }
    const primary = updateDeviceVoltage(doc, 'one', 'voltageKv', '110')
    expect(primary.devices[0]).toMatchObject({ voltageKv: 110, secondaryVoltageKv: 0.4 })
    const secondary = updateDeviceVoltage(primary, 'one', 'secondaryVoltageKv', '10')
    expect(secondary.devices[0]).toMatchObject({ voltageKv: 110, secondaryVoltageKv: 10 })
    expect(parseDocument(secondary)).toEqual(secondary)
  })
})
