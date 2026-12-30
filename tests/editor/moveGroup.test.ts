import { expect, it } from 'vitest'
import { createDraftStore } from '../../src/editor/draft'
import { emptyDocument } from '../../src/editor/model'
import type { Document } from '../../src/editor/model'
import { moveGroup } from '../../src/editor/moveGroup'

it('moves a group and its internal manual route as one undoable gesture', () => {
  const device = (id: string, x: number) => ({ id, name: '', kind: 'breaker' as const, voltageKv: 10 as const, position: { x, y: 0 }, normalPosition: 'open' as const })
  const doc: Document = { ...emptyDocument(), devices: [device('a', 0), device('b', 10), device('c', 20)], connections: [
    { id: 'inside', from: { deviceId: 'a', portId: 'top' }, to: { deviceId: 'b', portId: 'top' }, route: { mode: 'manual', via: [{ x: 5, y: 3 }] } },
    { id: 'outside', from: { deviceId: 'b', portId: 'bottom' }, to: { deviceId: 'c', portId: 'top' }, route: { mode: 'manual', via: [{ x: 15, y: 5 }] } },
  ] }
  const storage = new Map<string, string>()
  const store = createDraftStore(() => ({ getItem: key => storage.get(key) ?? null, setItem: (key, value) => { storage.set(key, value) }, removeItem: key => { storage.delete(key) } }))
  store.getState().update(doc)
  const baseline = store.getState().doc
  store.getState().update(moveGroup(baseline, ['a', 'b'], { x: 2, y: 4 }), true)
  store.getState().commitPreview()
  expect(store.getState().doc.devices.map(item => item.position)).toEqual([{ x: 2, y: 4 }, { x: 12, y: 4 }, { x: 20, y: 0 }])
  expect(store.getState().doc.connections[0].route).toEqual({ mode: 'manual', via: [{ x: 7, y: 7 }] })
  expect(store.getState().doc.connections[1].route).toEqual(doc.connections[1].route)
  store.getState().undo()
  expect(store.getState().doc).toEqual(baseline)
  store.getState().redo()
  expect(store.getState().doc.devices[0].position).toEqual({ x: 2, y: 4 })
})
