import { describe, expect, it } from 'vitest'
import { createDraftStore, DRAFT_KEY, fileBlob, MAX_FILE_BYTES } from './draft'
import { emptyDocument, parseDocument, removeConnections, withConnectionNames } from './model'

function memoryStorage(initial?: string) {
  const data = new Map<string, string>()
  if (initial !== undefined) data.set(DRAFT_KEY, initial)
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
}

describe('editor draft', () => {
  it('uses the localized default only for a new document and keeps names from data', () => {
    const fresh = createDraftStore(() => memoryStorage())
    expect(fresh.getState().doc.name).toBe('Новая схема')
    const imported = parseDocument({ ...emptyDocument(), name: 'Импортированная схема' })
    expect(imported.name).toBe('Импортированная схема')
    const restored = createDraftStore(() => memoryStorage(JSON.stringify({ ...emptyDocument(), name: 'Сохранённая схема' })))
    expect(restored.getState().doc.name).toBe('Сохранённая схема')
  })

  it('resets the saved draft and history without restoring it on reload', () => {
    const storage = memoryStorage()
    const store = createDraftStore(() => storage)
    store.getState().update(doc => ({ ...doc, name: 'ТП' }))
    store.getState().update(doc => ({ ...doc, name: 'preview' }), true)
    expect(store.getState().reset()).toBe(true)
    expect(store.getState()).toMatchObject({ doc: emptyDocument(), past: [], future: [], status: 'empty', dirty: false })
    expect(storage.getItem(DRAFT_KEY)).toBeNull()
    expect(createDraftStore(() => storage).getState().doc).toEqual(emptyDocument())
  })

  it('keeps the document and history when storage removal fails', () => {
    const storage = memoryStorage()
    const store = createDraftStore(() => ({ ...storage, removeItem: () => { throw new Error('failed') } }))
    store.getState().update(doc => ({ ...doc, name: 'ТП' }))
    const before = store.getState()
    expect(store.getState().reset()).toBe(false)
    expect(store.getState().doc).toEqual(before.doc)
    expect(store.getState().past).toEqual(before.past)
    expect(store.getState().validationError).toContain('Не удалось сбросить')
    expect(createDraftStore(() => storage).getState().doc.name).toBe('ТП')
  })

  it('protects invalid saved content from reset', () => {
    const storage = memoryStorage('{broken')
    const store = createDraftStore(() => storage)
    expect(store.getState().reset()).toBe(false)
    expect(storage.getItem(DRAFT_KEY)).toBe('{broken')
  })

  it('migrates legacy transformer power consistently on restoration and export', async () => {
    const legacy = { ...emptyDocument(), devices: [{ id: 'tr', name: 'Т1', kind: 'transformer' as const,
      voltageKv: 10 as const, position: { x: 1, y: 2 } }] }
    const storage = memoryStorage(JSON.stringify(legacy))
    const restored = createDraftStore(() => storage).getState().doc
    expect(restored).toEqual({ ...legacy, schemaVersion: '1.4', devices: [{ ...legacy.devices[0], powerKva: null }] })
    expect(JSON.parse(await fileBlob(legacy).text())).toEqual(restored)
  })

  it('undoes and redoes a connection deletion together with its automatic tap', () => {
    const store = createDraftStore(() => memoryStorage())
    const doc = { ...emptyDocument(), schemaVersion: '1.3' as const, devices: [
      { id: 'bus', name: '', kind: 'busbar' as const, voltageKv: 10 as const, position: { x: 0, y: 0 }, length: 10, taps: [{ id: 'tap', offset: 2, automatic: true as const }] },
      { id: 'breaker', name: '', kind: 'breaker' as const, voltageKv: 10 as const, position: { x: 2, y: 10 }, normalPosition: 'closed' as const },
    ], connections: [{ id: 'wire', from: { deviceId: 'bus', portId: 'tap' }, to: { deviceId: 'breaker', portId: 'top' }, route: { mode: 'auto' as const } }] }
    store.getState().update(doc)
    store.getState().update(previous => removeConnections(previous, () => true))
    expect(store.getState().doc.connections).toHaveLength(0)
    store.getState().undo()
    expect(store.getState().doc).toEqual(withConnectionNames(doc))
    store.getState().redo()
    expect(store.getState().doc.devices[0]).toMatchObject({ taps: [] })
  })

  it('saves committed changes and restores them without history', () => {
    const storage = memoryStorage()
    const store = createDraftStore(() => storage)
    store.getState().update(doc => ({ ...doc, name: 'ТП' }))
    expect(store.getState().status).toBe('saved')
    const restored = createDraftStore(() => storage).getState()
    expect(restored.doc.name).toBe('ТП')
    expect(restored.past).toEqual([])
  })

  it('groups preview into one undo, cancels and persists undo and redo', () => {
    const storage = memoryStorage()
    const store = createDraftStore(() => storage)
    store.getState().update(doc => ({ ...doc, name: 'one' }), true)
    store.getState().update(doc => ({ ...doc, name: 'two' }), true)
    expect(storage.getItem(DRAFT_KEY)).toBeNull()
    store.getState().commitPreview()
    expect(store.getState().past).toHaveLength(1)
    store.getState().undo()
    expect(createDraftStore(() => storage).getState().doc.name).toBe('Новая схема')
    store.getState().redo()
    expect(createDraftStore(() => storage).getState().doc.name).toBe('two')
    store.getState().update(doc => ({ ...doc, name: 'cancelled' }), true)
    store.getState().cancelPreview()
    expect(store.getState().doc.name).toBe('two')
    expect(createDraftStore(() => storage).getState().doc.name).toBe('two')
  })

  it('preserves invalid stored content until explicitly discarded', () => {
    const storage = memoryStorage('{broken')
    const store = createDraftStore(() => storage)
    store.getState().update(doc => ({ ...doc, name: 'new' }))
    expect(store.getState().status).toBe('invalid')
    expect(storage.getItem(DRAFT_KEY)).toBe('{broken')
    store.getState().discardInvalid()
    expect(createDraftStore(() => storage).getState().doc.name).toBe('new')
  })

  it('keeps changes in memory if storage is unavailable', () => {
    const store = createDraftStore(() => { throw new Error('unavailable') })
    store.getState().update(doc => ({ ...doc, name: 'new' }))
    expect(store.getState().status).toBe('unreadable')
    expect(store.getState().doc.name).toBe('new')
  })

  it('retains the last good draft when a later write fails', () => {
    const storage = memoryStorage()
    let fail = false
    const store = createDraftStore(() => ({
      ...storage,
      setItem: (key, value) => {
        if (fail) throw new Error('quota')
        storage.setItem(key, value)
      },
    }))
    store.getState().update(doc => ({ ...doc, name: 'saved' }))
    fail = true
    store.getState().update(doc => ({ ...doc, name: 'in memory' }))
    expect(store.getState().status).toBe('unavailable')
    expect(store.getState().doc.name).toBe('in memory')
    expect(createDraftStore(() => storage).getState().doc.name).toBe('saved')
  })

  it('does not overwrite an existing draft after a failed initial read', () => {
    const storage = memoryStorage(JSON.stringify({ ...emptyDocument(), name: 'previous' }))
    let failRead = true
    const store = createDraftStore(() => ({
      ...storage,
      getItem: key => {
        if (failRead) throw new Error('read failed')
        return storage.getItem(key)
      },
    }))
    failRead = false
    store.getState().update(doc => ({ ...doc, name: 'new' }))
    expect(store.getState().status).toBe('unreadable')
    expect(createDraftStore(() => storage).getState().doc.name).toBe('previous')
  })

  it('rejects invalid changes before committing or exporting', () => {
    const storage = memoryStorage()
    const store = createDraftStore(() => storage)
    const invalid = {
      ...emptyDocument(),
      devices: [{ id: 'a', name: '', kind: 'breaker' as const, voltageKv: 10 as const,
        position: { x: 10001, y: 0 }, normalPosition: 'closed' as const }],
    }
    store.getState().update(invalid)
    expect(store.getState().doc).toEqual(emptyDocument())
    expect(store.getState().validationError).not.toBeNull()
    expect(storage.getItem(DRAFT_KEY)).toBeNull()
    expect(() => fileBlob(invalid)).toThrow()
  })

  it('clears history when a document is replaced', () => {
    const store = createDraftStore(() => memoryStorage())
    store.getState().update(doc => ({ ...doc, name: 'previous' }))
    store.getState().replace({ ...emptyDocument(), name: 'imported' })
    store.getState().undo()
    expect(store.getState().doc.name).toBe('imported')
    expect(store.getState().past).toEqual([])
  })

  it('checks JSON export size in UTF-8 bytes', () => {
    expect(fileBlob(emptyDocument()).size).toBeLessThan(MAX_FILE_BYTES)
    const devices = Array.from({ length: 1000 }, (_, i) => ({
      id: `d${i}`, name: 'я'.repeat(200), kind: 'breaker' as const, voltageKv: 10 as const,
      position: { x: 0, y: 0 }, normalPosition: 'closed' as const,
    }))
    const connections = devices.map((device, i) => ({
      id: `c${i}`, from: { deviceId: device.id, portId: 'bottom' },
      to: { deviceId: devices[(i + 1) % devices.length].id, portId: 'top' },
      route: { mode: 'manual' as const, via: Array.from({ length: 200 }, () => ({ x: 0, y: 0 })) },
    }))
    expect(() => fileBlob({ ...emptyDocument(), devices, connections })).toThrow('лимит')
  })

  it('round-trips a UTF-8 document exactly at the export limit and rejects one byte more', async () => {
    const devices = Array.from({ length: 1000 }, (_, i) => ({
      id: `d${i}`, name: i === 0 ? 'ТП' : '', kind: 'breaker' as const, voltageKv: 10 as const,
      position: { x: 0, y: 0 }, normalPosition: 'closed' as const,
    }))
    const make = (count: number) => ({
      ...emptyDocument(), devices,
      connections: devices.map((device, i) => ({
        id: `c${i}`, from: { deviceId: device.id, portId: 'bottom' },
        to: { deviceId: devices[(i + 1) % devices.length].id, portId: 'top' },
        route: { mode: 'manual' as const, via: Array.from({ length: Math.min(200, Math.max(0, count - i * 200)) }, () => ({ x: 0, y: 0 })) },
      })),
    })
    const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value, null, 2)).length
    let low = 0, high = 200_000
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if (bytes(withConnectionNames(make(middle))) <= MAX_FILE_BYTES) low = middle
      else high = middle - 1
    }
    const value = make(low)
    const remaining = MAX_FILE_BYTES - bytes(withConnectionNames(value))
    expect(remaining + value.name.length).toBeLessThanOrEqual(200)
    value.name += 'x'.repeat(remaining)
    const blob = fileBlob(value)
    expect(blob.size).toBe(MAX_FILE_BYTES)
    expect(parseDocument(JSON.parse(await blob.text()))).toEqual(withConnectionNames(value))
    value.name += 'x'
    expect(bytes(withConnectionNames(value))).toBe(MAX_FILE_BYTES + 1)
    expect(() => fileBlob(value)).toThrow('лимит')
  })
})
