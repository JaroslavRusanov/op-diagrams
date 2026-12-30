import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createDraftStore } from '../../src/editor/draft'
import { DeviceGlyph } from '../../src/editor/DeviceGlyph'
import { emptyDocument, parseDocument, portVoltage, resolvePort, type Device } from '../../src/editor/model'
import { addPaletteDevice, isPaletteSelection, paletteDevice } from '../../src/editor/palette'
import { updateDeviceProperties } from '../../src/editor/properties'

describe('fuse', () => {
  const fuse = paletteDevice({ kind: 'fuse', voltageKv: 10 }, { x: 2, y: 3 }, 'fuse')
  it('creates a two-port fuse and preserves its position through JSON and undo', () => {
    expect(isPaletteSelection({ kind: 'fuse', voltageKv: 0.4 })).toBe(true)
    const doc = addPaletteDevice(emptyDocument(), fuse)
    expect(doc.schemaVersion).toBe('1.6')
    expect(doc.devices[0]).toMatchObject({ kind: 'fuse', normalPosition: 'closed' })
    expect(resolvePort(doc, { deviceId: 'fuse', portId: 'top' })).toEqual({ x: 2, y: 3 })
    expect(resolvePort(doc, { deviceId: 'fuse', portId: 'bottom' })).toEqual({ x: 2, y: 13 })
    expect(portVoltage(doc, { deviceId: 'fuse', portId: 'bottom' })).toBe(10)
    expect(parseDocument(JSON.parse(JSON.stringify(doc)))).toEqual(doc)
    expect(() => parseDocument({ ...doc, schemaVersion: '1.5' })).toThrow()
    const storage = new Map<string, string>()
    const draft = createDraftStore(() => ({
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => { storage.set(key, value) },
      removeItem: key => { storage.delete(key) },
    }))
    draft.getState().update(doc)
    const open = { ...fuse, normalPosition: 'open' } as Device
    draft.getState().update(updateDeviceProperties(draft.getState().doc, open))
    expect(draft.getState().committed.devices[0]).toMatchObject({ normalPosition: 'open' })
    draft.getState().undo()
    expect(draft.getState().committed.devices[0]).toMatchObject({ normalPosition: 'closed' })
    draft.getState().redo()
    expect(draft.getState().committed.devices[0]).toMatchObject({ normalPosition: 'open' })
  })

  it('rotates the disconnected fuse by 45 degrees', () => {
    if (fuse.kind !== 'fuse') throw new Error('Expected fuse')
    const closed = renderToStaticMarkup(<svg><DeviceGlyph device={fuse} /></svg>)
    const open = renderToStaticMarkup(<svg><DeviceGlyph device={{ ...fuse, normalPosition: 'open' }} /></svg>)
    expect(closed).not.toContain('rotate(-45')
    expect(open).toContain('rotate(-45 50 70)')
    expect(open).toContain('#008000')
  })

  it('preserves version 1.6 when changing transformer properties or adding other devices', () => {
    const transformer = paletteDevice({ kind: 'transformer', voltageKv: 10 }, { x: 0, y: 0 }, 'tr')
    const doc = addPaletteDevice(addPaletteDevice(emptyDocument(), fuse), transformer)
    expect(doc.schemaVersion).toBe('1.6')
    expect(parseDocument(doc)).toEqual(doc)
    expect(updateDeviceProperties(doc, transformer).schemaVersion).toBe('1.6')
  })
})
