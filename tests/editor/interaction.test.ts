import { describe, expect, it } from 'vitest'
import { connectionIssue, nearbyPorts, wireTarget, withPreviewTaps } from '../../src/editor/connectionTarget'
import { hitSegments } from '../../src/editor/hitTest'
import { emptyDocument } from '../../src/editor/model'
import type { Document } from '../../src/editor/model'

const doc: Document = {
  ...emptyDocument(), schemaVersion: '1.2',
  devices: [
    { id: 'a', name: '', kind: 'breaker', voltageKv: 10, position: { x: 0, y: 0 }, normalPosition: 'open' },
    { id: 'b', name: '', kind: 'breaker', voltageKv: 10, position: { x: 10, y: 0 }, normalPosition: 'open' },
    { id: 'c', name: '', kind: 'breaker', voltageKv: 6, position: { x: 5, y: -5 }, normalPosition: 'open' },
    { id: 'd', name: '', kind: 'breaker', voltageKv: 6, position: { x: 5, y: 5 }, normalPosition: 'open' },
  ],
  connections: [
    { id: 'h', from: { deviceId: 'a', portId: 'top' }, to: { deviceId: 'b', portId: 'top' }, route: { mode: 'manual', via: [] } },
    { id: 'v', from: { deviceId: 'c', portId: 'top' }, to: { deviceId: 'd', portId: 'top' }, route: { mode: 'manual', via: [] } },
  ],
}

describe('editor interaction targets', () => {
  it('finds both lines at a crossing without creating a connection', () => {
    expect(hitSegments(doc, { x: 5, y: 0 }, 0.3).map(hit => hit.id)).toEqual(['h', 'v'])
    expect(hitSegments(doc, { x: 2, y: 0 }, 0.3).map(hit => hit.id)).toEqual(['h'])
    expect(doc.connections).toHaveLength(2)
  })

  it('chooses the closest segment and reports an exact corner as ambiguous', () => {
    const line: Document = { ...doc, connections: [{
      ...doc.connections[0], route: { mode: 'manual', via: [{ x: 0, y: 5 }, { x: 10, y: 5 }] },
    }] }
    const nearHorizontal = hitSegments(line, { x: 0.2, y: 5 }, 0.5)[0]
    expect(nearHorizontal.index).toBe(1)
    expect(nearHorizontal.ambiguous).toBe(false)
    expect(hitSegments(line, { x: 0, y: 5 }, 0.5)[0].ambiguous).toBe(true)
  })
  it('identifies voltage mismatch, occupied ports and nearby ambiguous targets', () => {
    const from = { deviceId: 'a', portId: 'bottom' }
    expect(connectionIssue(doc, from, { deviceId: 'b', portId: 'bottom' })).toBeNull()
    expect(connectionIssue(doc, from, { deviceId: 'c', portId: 'bottom' })).toContain('Напряжения')
    expect(connectionIssue(doc, from, { deviceId: 'b', portId: 'top' })).toContain('уже подключён')
    expect(nearbyPorts(doc, { x: 5, y: 5 }, 0.1)).toHaveLength(2)
  })

  it('previews a new bus tap without changing the document', () => {
    const bus: Document['devices'][number] = { id: 'bus', name: '', kind: 'busbar', voltageKv: 10,
      position: { x: 10, y: 20 }, length: 10, taps: [] }
    const original: Document = { ...emptyDocument(), devices: [bus] }
    const preview = withPreviewTaps(original, { x: 14.1, y: 20 }, 0.3)
    expect(nearbyPorts(preview, { x: 14.1, y: 20 }, 0.3)).toHaveLength(1)
    expect(bus.taps).toEqual([])
    expect(nearbyPorts(original, { x: 14.1, y: 20 }, 0.3)).toEqual([])
    expect(wireTarget(original, { x: 14.1, y: 20 }, 0.3)).toEqual({ kind: 'tap', deviceId: 'bus', offset: 4 })
    expect(wireTarget(original, { x: 15, y: 25 }, 0.3)).toMatchObject({ kind: 'error' })
    expect(bus.taps).toEqual([])
  })

  it('distinguishes existing ports and rejects ambiguous wire targets', () => {
    expect(wireTarget(doc, { x: 0, y: 10 }, 0.1)).toEqual({ kind: 'port', ref: { deviceId: 'a', portId: 'bottom' } })
    expect(wireTarget(doc, { x: 5, y: 5 }, 0.1)).toMatchObject({ kind: 'error' })
  })
})
