import { describe, expect, it } from 'vitest'
import { createDraftStore, fileBlob } from '../../src/editor/draft'
import { connectionName, emptyDocument, parseDocument, type Document } from '../../src/editor/model'
import { prepareConnection } from '../../src/editor/prepareConnection'

const legacy: Document = {
  ...emptyDocument(),
  devices: [
    { id: 'a', name: 'Шина', kind: 'breaker', position: { x: 0, y: 0 }, voltageKv: 10, normalPosition: 'closed' },
    { id: 'b', name: '', kind: 'breaker', position: { x: 10, y: 0 }, voltageKv: 10, normalPosition: 'open' },
  ],
  connections: [{ id: 'wire', from: { deviceId: 'a', portId: 'bottom' }, to: { deviceId: 'b', portId: 'top' }, route: { mode: 'auto' } }],
}

describe('connection names', () => {
  it('uses endpoint names in order and falls back to the device id', () => {
    expect(connectionName(legacy, legacy.connections[0])).toBe('Шина --> b')
    expect(connectionName(legacy, { from: legacy.connections[0].to, to: legacy.connections[0].from })).toBe('b --> Шина')
  })

  it('updates names with device changes, undo and redo', () => {
    const storage = new Map<string, string>()
    const store = createDraftStore(() => ({
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => { storage.set(key, value) },
      removeItem: key => { storage.delete(key) },
    }))
    store.getState().update(legacy)
    expect(store.getState().doc.connections[0].name).toBe('Шина --> b')
    store.getState().update(doc => ({ ...doc, devices: doc.devices.map(device =>
      device.id === 'b' ? { ...device, name: 'Муфта' } : device) }))
    expect(store.getState().doc.connections[0].name).toBe('Шина --> Муфта')
    store.getState().undo()
    expect(store.getState().doc.connections[0].name).toBe('Шина --> b')
    store.getState().redo()
    expect(store.getState().doc.connections[0].name).toBe('Шина --> Муфта')
  })

  it('exports legacy documents with derived names and ignores stale stored names', async () => {
    expect(parseDocument(legacy)).toEqual(legacy)
    const exported = JSON.parse(await fileBlob(legacy).text())
    expect(exported.schemaVersion).toBe('1.7')
    expect(exported.connections[0].name).toBe('Шина --> b')
    exported.connections[0].name = 'устарело'
    expect(parseDocument(exported).connections[0].name).toBe('Шина --> b')
    delete exported.connections[0].name
    expect(() => parseDocument(exported)).toThrow()
  })

  it('creates another named connection in a version 1.7 document', () => {
    const doc = parseDocument({ ...legacy, schemaVersion: '1.7',
      connections: [{ ...legacy.connections[0], name: 'Шина --> b' }],
      devices: [...legacy.devices, { ...legacy.devices[1], id: 'c', name: 'Кабель', position: { x: 20, y: 0 } }],
    })
    const result = prepareConnection(doc, { deviceId: 'c', portId: 'top' }, null, { x: 20, y: 0 }, 0.7,
      { deviceId: 'b', portId: 'bottom' }, null, () => 'second')
    expect(result.kind).toBe('ready')
    if (result.kind === 'ready') {
      expect(parseDocument(result.doc).connections[1].name).toBe('b --> Кабель')
    }
  })

  it('prefixes a connection between two line terminations and updates it after renaming', async () => {
    const doc: Document = { ...emptyDocument(), schemaVersion: '1.6', devices: [
      { id: 'a', name: 'Муфта 1', kind: 'lineTermination', lineType: 'cable', voltageKv: 10, position: { x: 0, y: 0 } },
      { id: 'b', name: '', kind: 'lineTermination', lineType: 'cable', voltageKv: 10, position: { x: 30, y: 0 } },
    ], connections: [] }
    const from = { deviceId: 'a', portId: 'bottom' }, to = { deviceId: 'b', portId: 'bottom' }
    const result = prepareConnection(doc, to, null, { x: 30, y: 6.7 }, 0.1, from, null, () => 'wire')
    expect(result.kind).toBe('ready')
    if (result.kind !== 'ready') return
    const store = createDraftStore(() => ({ getItem: () => null, setItem: () => {}, removeItem: () => {} }))
    store.getState().update(result.doc)
    expect(store.getState().doc.connections[0].name).toBe('ЛЭП Муфта 1 --> b')
    store.getState().update(value => ({ ...value, devices: value.devices.map(device =>
      device.id === 'b' ? { ...device, name: 'Муфта 2' } : device) }))
    expect(store.getState().doc.connections[0].name).toBe('ЛЭП Муфта 1 --> Муфта 2')
    const exported = JSON.parse(await fileBlob(store.getState().doc).text())
    expect(parseDocument(exported).connections[0]).toMatchObject({ name: 'ЛЭП Муфта 1 --> Муфта 2', from, to })
  })

  it('accepts the longest derived line name and does not prefix a connection to another device', () => {
    const from = { deviceId: 'a', portId: 'bottom' }, to = { deviceId: 'b', portId: 'top' }
    const doc: Document = { ...emptyDocument(), schemaVersion: '1.7', devices: [
      { id: 'a', name: 'А'.repeat(200), kind: 'lineTermination', lineType: 'cable', voltageKv: 10, position: { x: 0, y: 0 } },
      { id: 'b', name: 'Б'.repeat(200), kind: 'lineTermination', lineType: 'overhead', voltageKv: 10, position: { x: 30, y: 0 } },
    ], connections: [] }
    const name = connectionName(doc, { from, to })
    expect(name).toHaveLength(409)
    expect(parseDocument({ ...doc, connections: [{ id: 'wire', name, from, to, route: { mode: 'auto' } }] }).connections[0].name).toBe(name)
    expect(connectionName(legacy, legacy.connections[0])).not.toMatch(/^ЛЭП /)
  })
})
