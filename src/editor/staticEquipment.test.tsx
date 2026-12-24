import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import i18n from '../i18n'
import { DeviceGlyph } from './DeviceGlyph'
import { createDraftStore } from './draft'
import { devicePortIds, emptyDocument, isSwitch, parseDocument, portVoltage, resolvePort, type Device } from './model'
import { createOperationalStore } from './operationalStore'
import { addPaletteDevice, isPaletteSelection, paletteDevice, paletteEntries, type PaletteSelection } from './palette'
import { applyDeviceProperties, updateDeviceProperties } from './properties'
import { symbols } from '../fragment/symbolCatalog'

const kinds = ['surgeArrester', 'currentTransformer', 'voltageTransformer', 'lineTermination'] as const
const create = (kind: typeof kinds[number]): Device => paletteDevice({ kind, voltageKv: 10 }, { x: 2, y: 3 }, kind)

describe('static primary equipment', () => {
  it.each(kinds)('round-trips %s without switch state', kind => {
    const device = create(kind)
    const doc = addPaletteDevice(emptyDocument(), device)
    expect(doc.schemaVersion).toBe('1.6')
    expect(isSwitch(device)).toBe(false)
    expect(parseDocument(JSON.parse(JSON.stringify(doc)))).toEqual(doc)
    expect(() => parseDocument({ ...doc, schemaVersion: '1.5' })).toThrow()
    expect(() => parseDocument({ ...doc, devices: [{ ...device, normalPosition: 'closed' }] })).toThrow()
    expect(portVoltage(doc, { deviceId: kind, portId: 'top' })).toBe(10)
    expect(resolvePort(doc, { deviceId: kind, portId: 'top' })).toEqual({ x: 2, y: 3 })
    expect(devicePortIds(device)).toEqual(kind === 'currentTransformer' ? ['top', 'bottom'] : ['top'])
    expect(resolvePort(doc, { deviceId: kind, portId: 'bottom' }))
      .toEqual(kind === 'currentTransformer' ? { x: 2, y: 13 } : null)
  })

  it('renders cable and overhead terminations with distinct fill and persists their type', () => {
    const cable = create('lineTermination')
    if (cable.kind !== 'lineTermination') throw new Error('Expected line termination')
    expect(cable.lineType).toBe('cable')
    const overhead = applyDeviceProperties(cable, { name: '', lineType: 'overhead' })
    const doc = updateDeviceProperties(addPaletteDevice(emptyDocument(), cable), overhead)
    expect(parseDocument(doc).devices[0]).toMatchObject({ lineType: 'overhead' })
    expect(() => applyDeviceProperties(cable, { name: '', lineType: 'unknown' })).toThrow()
    expect(() => parseDocument({ ...doc, devices: [{ ...overhead, lineType: 'unknown' }] })).toThrow()
    const render = (device: Device) => renderToStaticMarkup(<svg><DeviceGlyph device={device} /></svg>)
    expect(render(cable)).toContain('fill="var(--symbol-primary, #6600CC)"')
    expect(render(overhead)).toContain('d="M36 48H64L50 67Z" fill="none"')
  })

  it('does not make static equipment operationally switchable', () => {
    const storage = new Map<string, string>()
    const draft = createDraftStore(() => ({
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => { storage.set(key, value) },
      removeItem: key => { storage.delete(key) },
    }))
    for (const kind of kinds) draft.getState().update(doc => addPaletteDevice(doc, create(kind)))
    const operational = createOperationalStore(draft, () => 'dispatch')
    for (const kind of kinds) {
      operational.getState().toggle(kind)
      operational.getState().setPosition(kind, 'closed')
      expect(operational.getState().positions[kind]).toBeUndefined()
    }
  })

  it('offers the correct symbol in each voltage class', () => {
    const labels: Record<typeof kinds[number], string> = {
      surgeArrester: 'Ограничитель перенапряжения', currentTransformer: 'Трансформатор тока',
      voltageTransformer: 'Трансформатор напряжения', lineTermination: 'Концевая муфта кабельной ЛЭП',
    }
    for (const kind of kinds) {
      for (const voltageKv of [110, 10, 6, 0.4] as PaletteSelection['voltageKv'][])
        expect(isPaletteSelection({ kind, voltageKv })).toBe(true)
      const entry = paletteEntries.find(item => item.kind === kind)
      expect(entry && i18n.t(`palette:${symbols[entry.index].nameKey}`)).toBe(labels[kind])
    }
  })
})
