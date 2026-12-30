import { describe, expect, it } from 'vitest'
import { emptyDocument, moveSegment, parseDocument, portVoltage, removeConnections, resolvePort, routePoints, withTransformerVoltages } from '../../src/editor/model'
import type { Document } from '../../src/editor/model'

const doc: Document = {
  ...emptyDocument(),
  devices: [
    { id: 'bus', name: 'Шина', kind: 'busbar', voltageKv: 10, position: { x: 2, y: 3 }, length: 20, taps: [{ id: 'tap', offset: 5 }] },
    { id: 'qf', name: 'QF1', kind: 'breaker', voltageKv: 10, position: { x: 15, y: 20 }, normalPosition: 'closed' },
  ],
  connections: [{ id: 'wire', from: { deviceId: 'bus', portId: 'tap' }, to: { deviceId: 'qf', portId: 'top' }, route: { mode: 'auto' } }],
}

describe('editor document', () => {
  it('validates explicit transformer voltages in version 1.5 and preserves legacy meaning', () => {
    const transformer = { id: 'tr', name: '', kind: 'transformer' as const, voltageKv: 110 as const,
      secondaryVoltageKv: 10 as const, powerKva: null, position: { x: 0, y: 0 } }
    const modern: Document = { ...emptyDocument(), schemaVersion: '1.5', devices: [transformer] }
    expect(parseDocument(JSON.parse(JSON.stringify(modern)))).toEqual(modern)
    expect(portVoltage(modern, { deviceId: 'tr', portId: 'top' })).toBe(110)
    expect(portVoltage(modern, { deviceId: 'tr', portId: 'bottom' })).toBe(10)
    expect(() => parseDocument({ ...modern, devices: [{ ...transformer, secondaryVoltageKv: 35 }] })).toThrow()
    const { secondaryVoltageKv: _secondaryVoltageKv, ...missing } = transformer
    expect(() => parseDocument({ ...modern, devices: [missing] })).toThrow()
    expect(() => parseDocument({ ...modern, schemaVersion: '1.4' })).toThrow()
    const legacy = { ...emptyDocument(), schemaVersion: '1.4', devices: [{ ...missing, voltageKv: 10 }] }
    expect(portVoltage(parseDocument(legacy), { deviceId: 'tr', portId: 'bottom' })).toBe(0.4)
    const migrated = withTransformerVoltages(parseDocument(legacy))
    expect(migrated.devices[0]).toMatchObject({ secondaryVoltageKv: 0.4 })
    expect(parseDocument(JSON.parse(JSON.stringify(migrated)))).toEqual(migrated)
  })
  it('validates and round-trips transformer power without inventing legacy values', () => {
    const transformer = { id: 'tr', name: 'Т1', kind: 'transformer' as const, voltageKv: 10 as const, position: { x: 0, y: 0 } }
    const legacy = { ...emptyDocument(), devices: [transformer] }
    expect(parseDocument(legacy)).toEqual({ ...legacy, schemaVersion: '1.4', devices: [{ ...transformer, powerKva: null }] })
    for (const powerKva of [null, 400, 6.3, 630.1234]) {
      const value = { ...legacy, schemaVersion: '1.4' as const, devices: [{ ...transformer, powerKva }] }
      expect(parseDocument(JSON.parse(JSON.stringify(value)))).toEqual(value)
    }
    for (const powerKva of [0, -1, Infinity, '400']) {
      expect(() => parseDocument({ ...legacy, schemaVersion: '1.4', devices: [{ ...transformer, powerKva }] })).toThrow()
    }
    expect(() => parseDocument({ ...legacy, schemaVersion: '1.3', devices: [{ ...transformer, powerKva: 400 }] })).toThrow()
  })

  it('preserves legacy IDs, tap provenance and manual routes when migrating power', () => {
    const legacy: Document = { ...doc, devices: [...doc.devices, {
      id: 'tr', name: 'Т1', kind: 'transformer', voltageKv: 10, position: { x: 15, y: 30 },
    }], connections: [...doc.connections, {
      id: 'tr-wire', from: { deviceId: 'qf', portId: 'bottom' }, to: { deviceId: 'tr', portId: 'top' },
      route: { mode: 'manual', via: [{ x: 15, y: 30 }, { x: 20, y: 30 }] },
    }] }
    const migrated = parseDocument(legacy)
    expect(migrated).toEqual({ ...legacy, schemaVersion: '1.4', devices: [...doc.devices, { ...legacy.devices[2], powerKva: null }] })
    expect(parseDocument(JSON.parse(JSON.stringify(migrated)))).toEqual(migrated)
  })

  it.each([6, 10] as const)('round-trips the %s/0.4 kV training chain', voltageKv => {
    const position = { x: 0, y: 0 }
    const value: Document = { ...emptyDocument(), schemaVersion: '1.4', devices: [
      { id: 'hv', name: 'Шина ВН', kind: 'busbar', voltageKv, position, length: 10, taps: [{ id: 'hvt', offset: 1, automatic: true }] },
      { id: 'breaker', name: 'QF1', kind: 'breaker', voltageKv, position, normalPosition: 'closed' },
      { id: 'tr', name: 'Т1', kind: 'transformer', voltageKv, position, powerKva: null },
      { id: 'auto', name: 'QF2', kind: 'automaticBreaker', voltageKv: 0.4, position, normalPosition: 'closed' },
      { id: 'lv', name: 'Шина НН', kind: 'busbar', voltageKv: 0.4, position, length: 10, taps: [{ id: 'lvt', offset: 1, automatic: true }] },
    ], connections: [
      { id: 'c1', from: { deviceId: 'hv', portId: 'hvt' }, to: { deviceId: 'breaker', portId: 'top' }, route: { mode: 'auto' } },
      { id: 'c2', from: { deviceId: 'breaker', portId: 'bottom' }, to: { deviceId: 'tr', portId: 'top' }, route: { mode: 'auto' } },
      { id: 'c3', from: { deviceId: 'tr', portId: 'bottom' }, to: { deviceId: 'auto', portId: 'top' }, route: { mode: 'auto' } },
      { id: 'c4', from: { deviceId: 'auto', portId: 'bottom' }, to: { deviceId: 'lv', portId: 'lvt' }, route: { mode: 'auto' } },
    ] }
    expect(parseDocument(JSON.parse(JSON.stringify(value)))).toEqual(value)
    expect(() => parseDocument({ ...value, connections: [{ ...value.connections[0], to: { deviceId: 'auto', portId: 'top' } }] })).toThrow()
  })

  it('round-trips automatic tap provenance and removes only taps of deleted connections', () => {
    const bus = doc.devices[0]
    if (bus.kind !== 'busbar') throw new Error('Expected busbar')
    const value: Document = { ...doc, schemaVersion: '1.3', devices: [
      { ...bus, taps: [{ id: 'tap', offset: 5, automatic: true }, { id: 'manual', offset: 6 }, { id: 'unused', offset: 7, automatic: true }] },
      doc.devices[1],
    ] }
    const loaded = parseDocument(JSON.parse(JSON.stringify(value)))
    expect(loaded).toEqual(value)
    const result = removeConnections(loaded, connection => connection.id === 'wire')
    expect(result.connections).toEqual([])
    expect(result.devices[0]).toEqual({ ...bus, taps: [{ id: 'manual', offset: 6 }, { id: 'unused', offset: 7, automatic: true }] })
    expect(loaded).toEqual(value)
    expect(removeConnections(doc, () => true).devices[0]).toEqual(bus)
    expect(() => parseDocument({ ...value, schemaVersion: '1.2' })).toThrow()
    expect(() => parseDocument({ ...value, devices: [{ ...bus, taps: [{ id: 'tap', offset: 5, automatic: false }] }, doc.devices[1]] })).toThrow()
  })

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

  it('moves an internal segment without retaining its old bends', () => {
    const start = { x: 0, y: 0 }, end = { x: 10, y: 0 }
    const points = [start, { x: 0, y: 8 }, { x: 10, y: 8 }, end]
    const via = moveSegment(points, 1, 3)
    expect(via).toEqual([{ x: 0, y: 3 }, { x: 10, y: 3 }])
    const moved = routePoints(start, end, { mode: 'manual', via })
    expect(moved).toEqual([start, ...via, end])
    expect(moveSegment(moved, 1, 5)).toEqual([{ x: 0, y: 5 }, { x: 10, y: 5 }])
  })

  it('keeps endpoints fixed when moving the first, last or only segment', () => {
    const points = [{ x: 0, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 }, { x: 10, y: 10 }]
    expect(routePoints(points[0], points[3], { mode: 'manual', via: moveSegment(points, 0, 2) }))
      .toEqual([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 5 }, { x: 10, y: 5 }, { x: 10, y: 10 }])
    expect(routePoints(points[0], points[3], { mode: 'manual', via: moveSegment(points, 2, 8) }))
      .toEqual([{ x: 0, y: 0 }, { x: 0, y: 5 }, { x: 8, y: 5 }, { x: 8, y: 10 }, { x: 10, y: 10 }])
    const start = { x: 0, y: 0 }, end = { x: 10, y: 0 }
    expect(routePoints(start, end, { mode: 'manual', via: moveSegment([start, end], 0, 3) }))
      .toEqual([start, { x: 0, y: 3 }, { x: 10, y: 3 }, end])
  })

  it('keeps saved waypoints orthogonal when moving a collinear segment', () => {
    const points = [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }, { x: 0, y: 5 }, { x: 10, y: 5 }]
    const via = moveSegment(points, 2, 2)
    const saved: Document = { ...doc, connections: [{ ...doc.connections[0], route: { mode: 'manual', via } }] }
    expect(parseDocument(JSON.parse(JSON.stringify(saved)))).toEqual(saved)
    expect(via.every((p, i) => !i || p.x === via[i - 1].x || p.y === via[i - 1].y)).toBe(true)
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
    expect(parseDocument(JSON.parse(JSON.stringify(value)))).toEqual({ ...value, schemaVersion: '1.4', devices: devices.map(device =>
      device.kind === 'transformer' ? { ...device, powerKva: null } : device) })
    expect(resolvePort(value, { deviceId: 'tr', portId: 'bottom' })).toEqual({ x: 10, y: 30 })
    expect(() => parseDocument({ ...value, devices: [{ ...devices[2], normalPosition: 'closed' }] })).toThrow()
  })

  it('accepts earthing switches and separators in version 1.1 with two earthing ports', () => {
    const base = { name: '', voltageKv: 10 as const, position: { x: 10, y: 10 }, normalPosition: 'open' as const }
    const value: Document = { ...emptyDocument(), schemaVersion: '1.1', devices: [
      { ...base, id: 'earth', kind: 'earthingSwitch' },
      { ...base, id: 'separator', kind: 'separator' },
    ] }
    expect(parseDocument(value)).toEqual(value)
    expect(resolvePort(value, { deviceId: 'earth', portId: 'top' })).toEqual({ x: 7, y: 9 })
    expect(resolvePort(value, { deviceId: 'earth', portId: 'bottom' })).toEqual({ x: 7, y: 11 })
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
    expect(parseDocument(JSON.parse(JSON.stringify(value)))).toEqual({ ...value, schemaVersion: '1.4',
      devices: [...devices, { ...transformer, powerKva: null }] })
    expect(portVoltage(value, { deviceId: 'tr6', portId: 'top' })).toBe(6)
    expect(portVoltage(value, { deviceId: 'tr6', portId: 'bottom' })).toBe(0.4)
    expect(() => parseDocument({ ...value, schemaVersion: '1.1' })).toThrow()
    expect(() => parseDocument({ ...value, devices: [...devices, { ...transformer, voltageKv: 110 }] })).toThrow()
    expect(() => parseDocument({ ...value, connections: [{ ...value.connections[0], from: { deviceId: 'bus-1', portId: 'tap' } }] })).toThrow()
    expect(() => parseDocument({ ...value, connections: [{ ...value.connections[1], from: { deviceId: 'bus-2', portId: 'tap' } }] })).toThrow()
    expect(() => parseDocument({ ...value, devices: [{ ...devices[0], voltageKv: 35 }] })).toThrow()
  })
})
