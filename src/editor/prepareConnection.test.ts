import { describe, expect, it } from 'vitest'
import { createDraftStore } from './draft'
import { emptyDocument, type Document } from './model'
import { prepareConnection } from './prepareConnection'

const source = { deviceId: 'a', portId: 'bottom' }
const target = { deviceId: 'bus', portId: 'tap' }
const tap = { deviceId: 'bus', id: 'tap', offset: 4 }
const doc: Document = { ...emptyDocument(), devices: [
  { id: 'a', kind: 'breaker', name: '', position: { x: 0, y: 0 }, voltageKv: 10, normalPosition: 'open' },
  { id: 'bus', kind: 'busbar', name: '', position: { x: 0, y: 20 }, voltageKv: 10, length: 10, taps: [] },
] }
const prepare = (input: Document, endpoint = target, pendingTap = tap) =>
  prepareConnection(input, endpoint, pendingTap, { x: 4, y: 20 }, 0.3, source, null, () => 'line')

describe('prepareConnection', () => {
  it('creates a connection and automatic tap together without changing the original', () => {
    const result = prepare(doc)
    expect(result.kind).toBe('ready')
    if (result.kind !== 'ready') return
    expect(doc.devices[1]).toMatchObject({ taps: [] })
    expect(result.doc.devices[1]).toMatchObject({ taps: [{ id: 'tap', offset: 4, automatic: true }] })
    const storage = new Map<string, string>()
    const draft = createDraftStore(() => ({
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => { storage.set(key, value) },
      removeItem: key => { storage.delete(key) },
    }))
    draft.getState().replace(doc)
    draft.getState().update(result.doc)
    expect(draft.getState().committed.connections).toHaveLength(1)
    draft.getState().undo()
    expect(draft.getState().committed).toEqual(doc)
    draft.getState().redo()
    expect(draft.getState().committed.connections).toHaveLength(1)
  })

  it('keeps version 1.5 when creating an automatic tap', () => {
    const result = prepare({ ...doc, schemaVersion: '1.5' })
    expect(result.kind).toBe('ready')
    if (result.kind === 'ready') expect(result.doc.schemaVersion).toBe('1.5')
  })

  it('rejects a voltage mismatch and ambiguous target without creating a tap', () => {
    const wrongVoltage: Document = { ...doc, schemaVersion: '1.2', devices: doc.devices.map(d => d.id === 'bus' ? { ...d, voltageKv: 6 } : d) }
    expect(prepare(wrongVoltage)).toMatchObject({ kind: 'error', message: expect.stringContaining('Напряжения') })
    const ambiguous: Document = { ...doc, devices: [...doc.devices, {
      id: 'b', kind: 'breaker', name: '', position: { x: 4, y: 20 }, voltageKv: 10, normalPosition: 'open',
    }] }
    expect(prepare(ambiguous)).toMatchObject({ kind: 'error', message: expect.stringContaining('несколько') })
    expect(doc.devices[1]).toMatchObject({ taps: [] })
  })

  it('rejects occupied source and occupied target', () => {
    const occupied: Document = { ...doc, devices: [...doc.devices, {
      id: 'b', kind: 'breaker', name: '', position: { x: 20, y: 0 }, voltageKv: 10, normalPosition: 'open',
    }], connections: [{ id: 'existing', from: source, to: { deviceId: 'b', portId: 'bottom' }, route: { mode: 'auto' } }] }
    expect(prepare(occupied)).toMatchObject({ kind: 'error', message: expect.stringContaining('Исходный') })
    expect(prepareConnection(occupied, source, null, { x: 0, y: 10 }, 0.3, null, null, () => 'new'))
      .toMatchObject({ kind: 'error', message: expect.stringContaining('уже подключён') })
  })

  it('connects a cable termination to the lower earthing switch port after connecting its upper port', () => {
    const connected: Document = {
      ...emptyDocument(), schemaVersion: '1.6',
      devices: [
        { id: 'breaker', kind: 'breaker', name: '', position: { x: 0, y: 0 }, voltageKv: 10, normalPosition: 'closed' },
        { id: 'earth', kind: 'earthingSwitch', name: '', position: { x: 10, y: 20 }, voltageKv: 10, normalPosition: 'open' },
        { id: 'cable', kind: 'lineTermination', lineType: 'cable', name: '', position: { x: 20, y: 30 }, voltageKv: 10 },
      ],
      connections: [{ id: 'first', from: { deviceId: 'breaker', portId: 'bottom' }, to: { deviceId: 'earth', portId: 'top' }, route: { mode: 'auto' } }],
    }
    const result = prepareConnection(connected, { deviceId: 'earth', portId: 'bottom' }, null,
      { x: 7, y: 21 }, 0.7, { deviceId: 'cable', portId: 'top' }, null, () => 'second')
    expect(result.kind).toBe('ready')
    if (result.kind === 'ready') expect(result.doc.connections).toHaveLength(2)
  })
})
