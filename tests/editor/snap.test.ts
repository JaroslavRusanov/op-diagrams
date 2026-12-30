import { describe, expect, it } from 'vitest'
import { emptyDocument, parseDocument } from '../../src/editor/model'
import type { Document } from '../../src/editor/model'
import { applySnap, findSnap } from '../../src/editor/snap'

const device = (id: string, x: number, y: number) => ({
  id, name: '', kind: 'breaker' as const, voltageKv: 10 as const,
  position: { x, y }, normalPosition: 'open' as const,
})
const doc: Document = { ...emptyDocument(), devices: [device('a', 5, 0), device('b', 6, 10)] }

describe('connect by moving ports', () => {
  it('snaps one compatible free pair and preserves an explicit connection', () => {
    const snap = findSnap(doc, 'b')
    expect(snap.kind).toBe('match')
    if (snap.kind !== 'match') return
    const result = applySnap(doc, snap, 'wire')
    expect(result.devices[1].position).toEqual({ x: 5, y: 10 })
    expect(result.connections[0]).toMatchObject({ from: { deviceId: 'b', portId: 'top' }, to: { deviceId: 'a', portId: 'bottom' } })
    expect(parseDocument(result)).toEqual(result)
  })

  it('blocks occupied, incompatible and ambiguous ports', () => {
    const occupied: Document = { ...doc, connections: [{ id: 'c', from: { deviceId: 'a', portId: 'bottom' }, to: { deviceId: 'b', portId: 'top' }, route: { mode: 'auto' } }] }
    expect(findSnap(occupied, 'b').kind).toBe('blocked')
    const transformer: Document = { ...emptyDocument(), devices: [
      { id: 't', name: '', kind: 'transformer', voltageKv: 10, position: { x: 5, y: 0 } },
      device('b', 5, 20),
    ] }
    expect(findSnap(transformer, 'b').kind).toBe('blocked')
    expect(findSnap({ ...doc, devices: [...doc.devices, device('c', 5, 0)] }, 'b').kind).toBe('blocked')
    expect(findSnap({ ...doc, devices: [doc.devices[0], device('b', 8, 10)] }, 'b').kind).toBe('none')
  })

  it('rejects movement that would align two pairs of ports', () => {
    const value: Document = { ...emptyDocument(), devices: [
      device('a', 5, 0), device('b', 6, 10), device('c', 5, 20),
    ] }
    expect(findSnap(value, 'b').kind).toBe('blocked')
  })
})
