import { describe, expect, it } from 'vitest'
import { findCrossings } from '../../src/editor/crossings'
import { emptyDocument } from '../../src/editor/model'
import type { Document } from '../../src/editor/model'

describe('line crossing warnings', () => {
  it('detects self-crossings without flagging ordinary adjacent bends', () => {
    const devices: Document['devices'] = [
      { id: 'a', name: '', kind: 'breaker', voltageKv: 10, position: { x: 0, y: 0 }, normalPosition: 'open' },
      { id: 'b', name: '', kind: 'breaker', voltageKv: 10, position: { x: 5, y: -2 }, normalPosition: 'open' },
    ]
    const doc: Document = { ...emptyDocument(), devices, connections: [{
      id: 'c', from: { deviceId: 'a', portId: 'top' }, to: { deviceId: 'b', portId: 'top' },
      route: { mode: 'manual', via: [{ x: 10, y: 0 }, { x: 10, y: 5 }, { x: 5, y: 5 }] },
    }] }
    expect(findCrossings(doc).crossings).toEqual([{ from: { x: 5, y: 0 }, to: { x: 5, y: 0 } }])
    const backtrack: Document = { ...doc, connections: [{ ...doc.connections[0], route: { mode: 'manual', via: [{ x: 10, y: 0 }, { x: 5, y: 0 }] } }] }
    expect(findCrossings(backtrack).crossings).toContainEqual({ from: { x: 5, y: 0 }, to: { x: 10, y: 0 } })
  })

  it('caps the number of markers and reports an incomplete check', () => {
    const devices: Document['devices'] = Array.from({ length: 130 }, (_, i) => ({
      id: `d${i}`, name: '', kind: 'breaker', voltageKv: 10, position: { x: i % 2 ? 10 : 0, y: 0 }, normalPosition: 'open',
    }))
    const doc: Document = { ...emptyDocument(), devices, connections: Array.from({ length: 65 }, (_, i) => ({
      id: `c${i}`, from: { deviceId: `d${i * 2}`, portId: 'top' }, to: { deviceId: `d${i * 2 + 1}`, portId: 'top' }, route: { mode: 'manual', via: [] },
    })) }
    const result = findCrossings(doc)
    expect(result.crossings).toHaveLength(1000)
    expect(result.incomplete).toBe(true)
  })

  it('detects crossings, T contacts and overlaps without changing connections', () => {
    const devices: Document['devices'] = [
      [0, 0], [10, 0], [5, -5], [5, 5], [2, 0], [8, 0],
    ].map(([x, y], i) => ({ id: `d${i}`, name: '', kind: 'breaker', voltageKv: 10, position: { x, y }, normalPosition: 'open' }))
    const doc: Document = { ...emptyDocument(), devices, connections: [[0, 1], [2, 3], [4, 5]].map(([from, to], i) => ({
      id: `c${i}`, from: { deviceId: `d${from}`, portId: 'top' }, to: { deviceId: `d${to}`, portId: 'top' }, route: { mode: 'manual', via: [] },
    })) }
    const result = findCrossings(doc)
    expect(result.incomplete).toBe(false)
    expect(result.crossings).toContainEqual({ from: { x: 5, y: 0 }, to: { x: 5, y: 0 } })
    expect(result.crossings).toContainEqual({ from: { x: 2, y: 0 }, to: { x: 8, y: 0 } })
    expect(doc.connections).toHaveLength(3)
  })
})
