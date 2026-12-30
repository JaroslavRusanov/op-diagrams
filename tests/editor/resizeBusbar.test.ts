import { describe, expect, it } from 'vitest'
import { createDraftStore } from '../../src/editor/draft'
import { emptyDocument, parseDocument, resolvePort, type Document } from '../../src/editor/model'
import { resizeBusbar, type Busbar } from '../../src/editor/resizeBusbar'
import { labelPosition } from '../../src/editor/glyphGeometry'

const bus: Busbar = {
  id: 'bus', name: 'Шина', kind: 'busbar', voltageKv: 10, position: { x: 10, y: 5 }, length: 20,
  taps: [{ id: 'a', offset: 4 }, { id: 'b', offset: 15, automatic: true }],
}

describe('busbar resize', () => {
  it('moves the left edge while preserving the right edge and absolute tap positions', () => {
    for (const delta of [-5, 3, 100]) {
      const resized = resizeBusbar(bus, 'left', delta)
      expect(resized.position.x + resized.length).toBe(bus.position.x + bus.length)
      expect(resized.taps.map(tap => resized.position.x + tap.offset)).toEqual([14, 25])
      expect(labelPosition(resized).x - labelPosition(bus).x).toBe((resized.position.x - bus.position.x) * 10)
      expect(resized.taps[1].automatic).toBe(true)
    }
    expect(resizeBusbar(bus, 'left', 100)).toMatchObject({ position: { x: 14, y: 5 }, length: 16 })
  })

  it('changes the right edge without moving taps and respects both length limits', () => {
    expect(resizeBusbar(bus, 'right', 5)).toMatchObject({ position: bus.position, length: 25, taps: bus.taps })
    expect(resizeBusbar(bus, 'right', -100).length).toBe(15)
    expect(resizeBusbar({ ...bus, taps: [] }, 'right', -100).length).toBe(4)
    expect(resizeBusbar(bus, 'right', 1000).length).toBe(200)
    expect(resizeBusbar({ ...bus, taps: [] }, 'left', -1000).length).toBe(200)
    expect(resizeBusbar({ ...bus, taps: [] }, 'left', 1000).length).toBe(4)
    expect(resizeBusbar({ ...bus, position: { x: -9999, y: 5 } }, 'left', -100).position.x).toBe(-10000)
  })

  it('preserves connected endpoints and supports undo, redo and JSON round-trip', () => {
    const doc: Document = { ...emptyDocument(), schemaVersion: '1.3', devices: [bus, {
      id: 'breaker', name: '', kind: 'breaker', voltageKv: 10, position: { x: 14, y: 20 }, normalPosition: 'open',
    }], connections: [{ id: 'wire', from: { deviceId: 'bus', portId: 'a' }, to: { deviceId: 'breaker', portId: 'top' },
      route: { mode: 'manual', via: [{ x: 14, y: 10 }] } }] }
    const storage = new Map<string, string>()
    const store = createDraftStore(() => ({
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => { storage.set(key, value) },
      removeItem: key => { storage.delete(key) },
    }))
    store.getState().update(doc)
    const before = store.getState().doc
    store.getState().update({ ...before, devices: [resizeBusbar(bus, 'left', -6), before.devices[1]] }, true)
    store.getState().commitPreview()
    const after = store.getState().doc
    expect(resolvePort(after, { deviceId: 'bus', portId: 'a' })).toEqual(resolvePort(before, { deviceId: 'bus', portId: 'a' }))
    expect(after.connections).toEqual(before.connections)
    expect(parseDocument(JSON.parse(JSON.stringify(after)))).toEqual(after)
    store.getState().undo()
    expect(store.getState().doc).toEqual(before)
    store.getState().redo()
    expect(store.getState().doc).toEqual(after)
  })
})
