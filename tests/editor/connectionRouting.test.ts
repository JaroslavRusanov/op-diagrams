import { describe, expect, it } from 'vitest'
import { connectionRoute, previewRoute } from '../../src/editor/connectionRouting'
import { hitSegments } from '../../src/editor/hitTest'
import { emptyDocument, type Device, type Document } from '../../src/editor/model'
import { prepareConnection } from '../../src/editor/prepareConnection'
import { deviceBounds } from '../../src/editor/marquee'

const device = (id: string, x: number, y: number): Device => ({
  id, kind: 'breaker', name: id, voltageKv: 10, position: { x, y }, normalPosition: 'open',
})
const doc: Document = { ...emptyDocument(), devices: [
  device('a', 0, 0), device('b', 30, 0), device('obstacle', 15, -5),
], connections: [{
  id: 'wire', from: { deviceId: 'a', portId: 'top' },
  to: { deviceId: 'b', portId: 'top' }, route: { mode: 'auto' },
}] }

describe('connection routing around equipment', () => {
  it('routes around an element using orthogonal segments and the same path for hit testing', () => {
    const route = connectionRoute(doc, doc.connections[0])
    expect(route.issue).toBeNull()
    expect(route.points[0]).toEqual({ x: 0, y: 0 })
    expect(route.points.at(-1)).toEqual({ x: 30, y: 0 })
    expect(route.points.length).toBe(4)
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1], b = route.points[i]
      expect(a.x === b.x || a.y === b.y).toBe(true)
      const box = deviceBounds(doc.devices[2])
      const crosses = a.x === b.x
        ? a.x > box.left && a.x < box.right && Math.max(a.y, b.y) > box.top && Math.min(a.y, b.y) < box.bottom
        : a.y > box.top && a.y < box.bottom && Math.max(a.x, b.x) > box.left && Math.min(a.x, b.x) < box.right
      expect(crosses).toBe(false)
      expect(hitSegments(doc, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 0.1).map(hit => hit.id)).toContain('wire')
    }
    expect(previewRoute(doc, doc.connections[0].from, { x: 30, y: 0 }, doc.connections[0].to).points).toEqual(route.points)
    expect(doc.connections[0].route).toEqual({ mode: 'auto' })
  })

  it('keeps unobstructed paths unchanged and reroutes after an obstacle moves', () => {
    const clear = { ...doc, devices: doc.devices.filter(item => item.id !== 'obstacle') }
    expect(connectionRoute(clear, clear.connections[0]).points).toEqual([{ x: 0, y: 0 }, { x: 30, y: 0 }])
    expect(connectionRoute(doc, doc.connections[0]).points.length).toBeGreaterThan(2)
  })

  it('preserves a manual path and warns when it crosses or approaches an element', () => {
    const connection = { ...doc.connections[0], route: { mode: 'manual' as const, via: [] } }
    const route = connectionRoute({ ...doc, connections: [connection] }, connection)
    expect(route).toEqual({ points: [{ x: 0, y: 0 }, { x: 30, y: 0 }], issue: 'manual' })
    expect(connection.route.via).toEqual([])
  })

  it('does not draw or create an automatic route when a port lies inside an obstacle', () => {
    const blocked: Document = { ...doc, devices: [doc.devices[0], doc.devices[1], device('obstacle', 0, -5)] }
    expect(connectionRoute(blocked, blocked.connections[0])).toEqual({ points: [], issue: 'blocked' })
    const result = prepareConnection({ ...blocked, connections: [] }, blocked.connections[0].to, null,
      { x: 30, y: 0 }, 0.1, blocked.connections[0].from, null, () => 'new')
    expect(result).toMatchObject({ kind: 'error', message: expect.stringContaining('обход') })
  })

  it('ignores distant obstacles without hiding a valid route', () => {
    const extra = Array.from({ length: 40 }, (_, i) => device(`extra-${i}`, 100 + i * 10, 100 + i * 20))
    const complex = { ...doc, devices: [...doc.devices, ...extra] }
    expect(connectionRoute(complex, complex.connections[0]).issue).toBeNull()
  })

  it('reports the computational limit without drawing an unverified route', () => {
    const extra = Array.from({ length: 34 }, (_, i) => device(`extra-${i}`, 8 + i * 2, -20 + i))
    const complex: Document = { ...doc, devices: [device('a', 0, 0), device('b', 100, 0), ...extra] }
    expect(connectionRoute(complex, complex.connections[0])).toEqual({ points: [], issue: 'limit' })
  })

  it('avoids the interiors of both endpoint devices and warns on a manual route through them', () => {
    const vertical: Document = { ...emptyDocument(), devices: [device('a', 0, 0), device('b', 0, 30)],
      connections: [{ id: 'vertical', from: { deviceId: 'a', portId: 'top' },
        to: { deviceId: 'b', portId: 'top' }, route: { mode: 'auto' } }] }
    const route = connectionRoute(vertical, vertical.connections[0])
    expect(route.issue).toBeNull()
    expect(route.points).not.toEqual([{ x: 0, y: 0 }, { x: 0, y: 30 }])
    const manual = { ...vertical.connections[0], route: { mode: 'manual' as const, via: [] } }
    expect(connectionRoute({ ...vertical, connections: [manual] }, manual).issue).toBe('manual')
  })

  it('keeps clearance from connected devices when a route needs rerouting', () => {
    const earth: Device = {
      id: 'earth', kind: 'earthingSwitch', name: '', voltageKv: 10,
      position: { x: 10, y: 20 }, normalPosition: 'open',
    }
    const value: Document = { ...emptyDocument(), devices: [earth, device('b', 30, 20)],
      connections: [{ id: 'wire', from: { deviceId: 'earth', portId: 'bottom' },
        to: { deviceId: 'b', portId: 'top' }, route: { mode: 'auto' } }] }
    const route = connectionRoute(value, value.connections[0])
    expect(route.issue).toBeNull()
    const box = deviceBounds(earth)
    for (const point of route.points) {
      if (point.x === 7 && point.y === 21) continue
      expect(point.x <= box.left - 1 || point.x >= box.right + 1 ||
        point.y <= box.top - 1 || point.y >= box.bottom + 1).toBe(true)
    }
  })

  it('leaves a busbar tap vertically instead of running along the busbar', () => {
    const bus: Device = { id: 'bus', kind: 'busbar', name: '', voltageKv: 10,
      position: { x: 0, y: 0 }, length: 20, taps: [{ id: 'tap', offset: 10 }] }
    const value: Document = { ...emptyDocument(), devices: [bus, device('b', 30, 0)],
      connections: [{ id: 'wire', from: { deviceId: 'bus', portId: 'tap' },
        to: { deviceId: 'b', portId: 'top' }, route: { mode: 'auto' } }] }
    const route = connectionRoute(value, value.connections[0])
    expect(route.issue).toBeNull()
    expect(route.points[1].x).toBe(route.points[0].x)
    expect(route.points[1].y).not.toBe(route.points[0].y)
  })

  it.each([0, 20])('leaves the busbar vertically from its end tap at %s', offset => {
    const bus: Device = { id: 'bus', kind: 'busbar', name: '', voltageKv: 10,
      position: { x: 0, y: 0 }, length: 20, taps: [{ id: 'tap', offset }] }
    const value: Document = { ...emptyDocument(), devices: [bus, device('b', offset === 0 ? -10 : 30, 0)],
      connections: [{ id: 'wire', from: { deviceId: 'bus', portId: 'tap' },
        to: { deviceId: 'b', portId: 'top' }, route: { mode: 'auto' } }] }
    const route = connectionRoute(value, value.connections[0])
    expect(route.issue).toBeNull()
    expect(route.points[1].x).toBe(route.points[0].x)
    expect(route.points[1].y).not.toBe(route.points[0].y)
  })

  it('uses one turn instead of two when paths have the same length', () => {
    const value: Document = { ...emptyDocument(), devices: [device('a', 0, 0), device('b', 10, 30)],
      connections: [{ id: 'wire', from: { deviceId: 'a', portId: 'bottom' },
        to: { deviceId: 'b', portId: 'top' }, route: { mode: 'auto' } }] }
    const points = connectionRoute(value, value.connections[0]).points
    expect(points).toHaveLength(3)
    expect(points[0]).toEqual({ x: 0, y: 10 })
    expect(points.at(-1)).toEqual({ x: 10, y: 30 })
  })
})
