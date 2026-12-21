import { describe, expect, it } from 'vitest'
import { emptyDocument, moveSegment, parseDocument, portVoltage, resolvePort, routePoints } from './model'
import type { Document } from './model'

const doc: Document = {
  ...emptyDocument(),
  devices: [
    { id: 'bus', name: 'Шина', kind: 'busbar', voltageKv: 10, position: { x: 2, y: 3 }, length: 20, taps: [{ id: 'tap', offset: 5 }] },
    { id: 'qf', name: 'QF1', kind: 'breaker', voltageKv: 10, position: { x: 15, y: 20 }, normalPosition: 'closed' },
  ],
  connections: [{ id: 'wire', from: { deviceId: 'bus', portId: 'tap' }, to: { deviceId: 'qf', portId: 'top' }, route: { mode: 'auto' } }],
}

describe('editor document', () => {
  it('round-trips connections and manual routes', () => {
    const points = routePoints({ x: 7, y: 3 }, { x: 15, y: 20 }, { mode: 'auto' })
    const via = moveSegment(points, 1, 13)
    const saved: Document = { ...doc, connections: [{ ...doc.connections[0], route: { mode: 'manual', via } }] }
    expect(parseDocument(JSON.parse(JSON.stringify(saved)))).toEqual(saved)
    const moved = routePoints({ x: 8, y: 4 }, { x: 20, y: 22 }, { mode: 'manual', via })
    expect(moved[0]).toEqual({ x: 8, y: 4 })
    expect(moved.at(-1)).toEqual({ x: 20, y: 22 })
    expect(moved.every((p, i) => i === 0 || p.x === moved[i - 1].x || p.y === moved[i - 1].y)).toBe(true)
    expect(resolvePort(doc, { deviceId: 'bus', portId: 'tap' })).toEqual({ x: 7, y: 3 })
  })

  it('rejects invalid references, taps, diagonal manual routes and duplicate ports', () => {
    const invalid = (change: object) => ({ ...doc, ...change })
    expect(() => parseDocument(invalid({ connections: [{ ...doc.connections[0], to: { deviceId: 'qf', portId: 'absent' } }] }))).toThrow()
    expect(() => parseDocument(invalid({ devices: [{ ...doc.devices[0], length: 4 }, doc.devices[1]] }))).toThrow()
    expect(() => parseDocument(invalid({ connections: [{ ...doc.connections[0], route: { mode: 'manual', via: [{ x: 1, y: 1 }, { x: 2, y: 2 }] } }] }))).toThrow()
    expect(() => parseDocument(invalid({ connections: [doc.connections[0], { ...doc.connections[0], id: 'wire-2' }] }))).toThrow()
  })

  it('round-trips additional switches and keeps the enlarged transformer ports aligned', () => {
    const base = { name: '', voltageKv: 10 as const, position: { x: 10, y: 10 } }
    const devices: Document['devices'] = [
      { ...base, id: 'ds', kind: 'disconnector', normalPosition: 'open' },
      { ...base, id: 'auto', kind: 'automaticBreaker', normalPosition: 'closed' },
      { ...base, id: 'cart', kind: 'carriage', normalPosition: 'open', carriagePosition: 'repair' },
      { ...base, id: 'tr', kind: 'transformer' },
    ]
    const value = { ...emptyDocument(), devices }
    expect(parseDocument(JSON.parse(JSON.stringify(value)))).toEqual(value)
    expect(resolvePort(value, { deviceId: 'tr', portId: 'bottom' })).toEqual({ x: 10, y: 30 })
    expect(() => parseDocument({ ...value, devices: [{ ...devices[2], normalPosition: 'closed' }] })).toThrow()
  })

  it('accepts earthing switches and separators in version 1.1 with one earthing port', () => {
    const base = { name: '', voltageKv: 10 as const, position: { x: 10, y: 10 }, normalPosition: 'open' as const }
    const value: Document = { ...emptyDocument(), schemaVersion: '1.1', devices: [
      { ...base, id: 'earth', kind: 'earthingSwitch' },
      { ...base, id: 'separator', kind: 'separator' },
    ] }
    expect(parseDocument(value)).toEqual(value)
    expect(resolvePort(value, { deviceId: 'earth', portId: 'top' })).toEqual({ x: 10, y: 10 })
    expect(resolvePort(value, { deviceId: 'earth', portId: 'bottom' })).toBeNull()
    expect(() => parseDocument({ ...value, schemaVersion: '1.0' })).toThrow()
  })

  it('round-trips separate voltage classes and rejects incompatible connections', () => {
    const devices: Document['devices'] = [110, 10, 6, 0.4].map((voltageKv, index) => ({
      id: `bus-${index}`, name: '', kind: 'busbar', voltageKv: voltageKv as 110 | 10 | 6 | 0.4,
      position: { x: index * 10, y: 10 }, length: 10, taps: [{ id: 'tap', offset: 0 }],
    }))
    const transformer: Document['devices'][number] = { id: 'tr6', name: '', kind: 'transformer', voltageKv: 6, position: { x: 10, y: 20 } }
    const value: Document = { ...emptyDocument(), schemaVersion: '1.2', devices: [...devices, transformer], connections: [
      { id: 'hv', from: { deviceId: 'bus-2', portId: 'tap' }, to: { deviceId: 'tr6', portId: 'top' }, route: { mode: 'auto' } },
      { id: 'lv', from: { deviceId: 'bus-3', portId: 'tap' }, to: { deviceId: 'tr6', portId: 'bottom' }, route: { mode: 'auto' } },
    ] }
    expect(parseDocument(JSON.parse(JSON.stringify(value)))).toEqual(value)
    expect(portVoltage(value, { deviceId: 'tr6', portId: 'top' })).toBe(6)
    expect(portVoltage(value, { deviceId: 'tr6', portId: 'bottom' })).toBe(0.4)
    expect(() => parseDocument({ ...value, schemaVersion: '1.1' })).toThrow()
    expect(() => parseDocument({ ...value, devices: [...devices, { ...transformer, voltageKv: 110 }] })).toThrow()
    expect(() => parseDocument({ ...value, connections: [{ ...value.connections[0], from: { deviceId: 'bus-1', portId: 'tap' } }] })).toThrow()
    expect(() => parseDocument({ ...value, connections: [{ ...value.connections[1], from: { deviceId: 'bus-2', portId: 'tap' } }] })).toThrow()
    expect(() => parseDocument({ ...value, devices: [{ ...devices[0], voltageKv: 35 }] })).toThrow()
  })
})
