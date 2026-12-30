import { describe, expect, it } from 'vitest'
import { lineJumps } from '../../src/editor/lineJumps'
import { emptyDocument } from '../../src/editor/model'
import type { Document } from '../../src/editor/model'

const device = (id: string, x: number, y: number): Document['devices'][number] => ({
  id, name: '', kind: 'breaker', voltageKv: 10, position: { x, y }, normalPosition: 'open',
})
const cross: Document = { ...emptyDocument(), devices: [
  device('a', 0, 0), device('b', 20, 0), device('c', 10, -20), device('d', 10, 10),
], connections: [
  { id: 'horizontal', from: { deviceId: 'a', portId: 'top' }, to: { deviceId: 'b', portId: 'top' }, route: { mode: 'manual', via: [] } },
  { id: 'vertical', from: { deviceId: 'c', portId: 'top' }, to: { deviceId: 'd', portId: 'top' }, route: { mode: 'manual', via: [] } },
] }

describe('line crossing symbols', () => {
  it('adds an arc and a visible clearance without changing connections', () => {
    const snapshot = JSON.stringify(cross)
    const result = lineJumps(cross)
    expect(result.crossings).toEqual([{ x: 10, y: 0 }])
    expect(result.paths.get('horizontal')).toBe('M 0 0 L 95 0 A 5 5 0 0 1 105 0 L 200 0')
    expect(result.paths.get('vertical')).toBe('M 100 -200 L 100 -8.5 M 100 -1.5 L 100 100')
    expect(JSON.stringify(cross)).toBe(snapshot)
  })

  it('keeps the arc above the line when its route direction is reversed', () => {
    const original = cross.connections[0]
    const reversed: Document = { ...cross, connections: [{ ...original, from: original.to, to: original.from }, cross.connections[1]] }
    expect(lineJumps(reversed).paths.get('horizontal')).toBe('M 200 0 L 105 0 A 5 5 0 0 0 95 0 L 0 0')
  })

  it('keeps the same clearance when the vertical route is reversed', () => {
    const original = cross.connections[1]
    const reversed: Document = { ...cross, connections: [cross.connections[0], { ...original, from: original.to, to: original.from }] }
    expect(lineJumps(reversed).paths.get('vertical')).toBe('M 100 100 L 100 -1.5 M 100 -8.5 L 100 -200')
  })

  it('draws separated crossings and rejects crossings too close together', () => {
    const extra = (x: number): Document => ({ ...cross, devices: [...cross.devices, device('e', x, -20), device('f', x, 10)],
      connections: [...cross.connections, { id: 'second', from: { deviceId: 'e', portId: 'top' }, to: { deviceId: 'f', portId: 'top' }, route: { mode: 'manual', via: [] } }] })
    expect(lineJumps(extra(15)).crossings).toEqual([{ x: 10, y: 0 }, { x: 15, y: 0 }])
    expect(lineJumps(extra(11)).crossings).toEqual([])
  })

  it('does not mark T contacts, nearby symbols, or a third line as a safe crossing', () => {
    const tContact = { ...cross, devices: cross.devices.map(d => d.id === 'd' ? { ...d, position: { x: 10, y: 0 } } : d) }
    expect(lineJumps(tContact).crossings).toEqual([])
    expect(lineJumps({ ...cross, devices: [...cross.devices, device('overlap', 10, -5)] }).crossings).toEqual([])
    const third: Document = { ...cross, devices: [...cross.devices, device('e', 10, -25), device('f', 10, 20)],
      connections: [...cross.connections, { id: 'third', from: { deviceId: 'e', portId: 'top' }, to: { deviceId: 'f', portId: 'top' }, route: { mode: 'manual', via: [] } }] }
    expect(lineJumps(third).crossings).toEqual([])
  })

  it('reports an incomplete check for too many segments', () => {
    const devices = Array.from({ length: 802 }, (_, i) => device(`d${i}`, i * 5, 0))
    const connections: Document['connections'] = Array.from({ length: 801 }, (_, i) => ({
      id: `c${i}`, from: { deviceId: `d${i}`, portId: 'top' }, to: { deviceId: `d${i + 1}`, portId: 'top' }, route: { mode: 'auto' },
    }))
    expect(lineJumps({ ...emptyDocument(), devices, connections })).toEqual({ paths: new Map(), crossings: [], incomplete: true })
  })
})
