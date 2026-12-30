import { describe, expect, it } from 'vitest'
import { createDraftStore, fileBlob } from '../../src/editor/draft'
import { emptyDocument, parseDocument, removeConnections, resolvePort, type Document } from '../../src/editor/model'
import { addPaletteDevice, paletteDevice } from '../../src/editor/palette'
import { findTapAt, setTapNumber } from '../../src/editor/tapNumber'
import { prepareConnection } from '../../src/editor/prepareConnection'
import { resizeBusbar } from '../../src/editor/resizeBusbar'

const original: Document = { ...emptyDocument(), schemaVersion: '1.3', devices: [
  { id: 'bus', name: 'Шина', kind: 'busbar', voltageKv: 10, position: { x: 0, y: 0 }, length: 10,
    taps: [{ id: 'a', offset: 2, automatic: true }, { id: 'b', offset: 6, automatic: true }] },
  { id: 'breaker', name: 'Q', kind: 'breaker', voltageKv: 10, position: { x: 2, y: 20 }, normalPosition: 'open' },
], connections: [{ id: 'wire', from: { deviceId: 'bus', portId: 'a' }, to: { deviceId: 'breaker', portId: 'top' }, route: { mode: 'auto' } }] }

describe('busbar tap numbers', () => {
  it('stores the number on the tap, keeps its ID and updates schema without moving the endpoint', async () => {
    const updated = setTapNumber(original, 'bus', 'a', '1А')
    expect(updated.schemaVersion).toBe('1.8')
    expect(updated.devices[0]).toMatchObject({ taps: [{ id: 'a', offset: 2, number: '1А', automatic: true }, { id: 'b' }] })
    expect(resolvePort(updated, { deviceId: 'bus', portId: 'a' })).toEqual(resolvePort(original, { deviceId: 'bus', portId: 'a' }))
    expect(updated.connections[0]).toMatchObject({ id: 'wire', from: { deviceId: 'bus', portId: 'a' } })
    expect(parseDocument(JSON.parse(await fileBlob(updated).text()))).toEqual(updated)
    expect(parseDocument(original)).toEqual(original)
    expect(() => parseDocument({ ...updated, schemaVersion: '1.7' })).toThrow()
  })

  it('preserves a numbered automatic tap after disconnect, but removes an unnumbered one', () => {
    const numbered = setTapNumber(original, 'bus', 'a', '1')
    expect(removeConnections(numbered, () => true).devices[0]).toMatchObject({
      taps: [{ id: 'a', offset: 2, automatic: true, number: '1' }, { id: 'b', offset: 6, automatic: true }],
    })
    expect(removeConnections(original, () => true).devices[0]).toMatchObject({
      taps: [{ id: 'b', offset: 6, automatic: true }],
    })
  })

  it('supports changing, clearing, undo and redo', () => {
    const storage = new Map<string, string>()
    const store = createDraftStore(() => ({ getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => { storage.set(key, value) }, removeItem: key => { storage.delete(key) } }))
    store.getState().update(original)
    store.getState().update(doc => setTapNumber(doc, 'bus', 'a', '1А'))
    store.getState().update(doc => setTapNumber(doc, 'bus', 'a', '2'))
    store.getState().undo()
    expect(store.getState().doc.devices[0]).toMatchObject({ taps: [{ id: 'a', number: '1А' }, { id: 'b' }] })
    store.getState().redo()
    expect(store.getState().doc.devices[0]).toMatchObject({ taps: [{ id: 'a', number: '2' }, { id: 'b' }] })
    store.getState().update(doc => setTapNumber(doc, 'bus', 'a', ''))
    const bus = store.getState().doc.devices[0]
    expect(bus.kind === 'busbar' && bus.taps[0]).not.toHaveProperty('number')
    expect(store.getState().doc.schemaVersion).toBe('1.8')
  })

  it('rejects invalid numbers and keeps version 1.8 when adding devices', () => {
    expect(() => setTapNumber(original, 'bus', 'a', 'x'.repeat(21))).toThrow()
    expect(() => setTapNumber(original, 'bus', 'a', '1\n2')).toThrow()
    const updated = setTapNumber(original, 'bus', 'a', '1')
    expect(() => parseDocument({ ...updated, devices: updated.devices.map(device => device.kind === 'busbar'
      ? { ...device, taps: [{ ...device.taps[0], number: 12 }] } : device) })).toThrow()
    const added = addPaletteDevice(updated, paletteDevice({ kind: 'breaker', voltageKv: 10 }, { x: 40, y: 0 }, 'new'))
    expect(added.schemaVersion).toBe('1.8')
    expect(parseDocument(added)).toEqual(added)
    const target = { deviceId: 'new', portId: 'top' }
    const result = prepareConnection(added, target, null, { x: 40, y: 0 }, 0.2,
      { deviceId: 'bus', portId: 'b' }, null, () => 'new-wire')
    expect(result.kind).toBe('ready')
    if (result.kind === 'ready') expect(parseDocument(result.doc).schemaVersion).toBe('1.8')
  })

  it('keeps tap numbers during busbar resizing', () => {
    const numbered = setTapNumber(original, 'bus', 'a', '1А')
    const bus = numbered.devices[0]
    if (bus.kind !== 'busbar') throw new Error('Expected busbar')
    expect(resizeBusbar(bus, 'left', -2).taps[0]).toMatchObject({ id: 'a', offset: 4, number: '1А' })
  })

  it('selects the nearest adjacent tap and rejects an exact tie', () => {
    const bus = original.devices[0]
    if (bus.kind !== 'busbar') throw new Error('Expected busbar')
    const doc = { ...original, devices: [{ ...bus, taps: [{ id: 'a', offset: 2 }, { id: 'b', offset: 3 }] }] }
    expect(findTapAt(doc, { x: 2, y: 0 }, 1)).toEqual({ kind: 'match', ref: { deviceId: 'bus', portId: 'a' } })
    expect(findTapAt(doc, { x: 3, y: 0 }, 1)).toEqual({ kind: 'match', ref: { deviceId: 'bus', portId: 'b' } })
    expect(findTapAt(doc, { x: 2.5, y: 0 }, 1)).toEqual({ kind: 'ambiguous' })
  })
})
