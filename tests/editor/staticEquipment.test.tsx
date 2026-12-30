import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import i18n from '../../src/i18n'
import { DeviceGlyph } from '../../src/editor/DeviceGlyph'
import { createDraftStore } from '../../src/editor/draft'
import { devicePortIds, emptyDocument, isSwitch, parseDocument, portVoltage, resolvePort, type Device } from '../../src/editor/model'
import { createOperationalStore } from '../../src/editor/operationalStore'
import { addPaletteDevice, paletteDevice, paletteEntries } from '../../src/editor/palette'
import { applyDeviceProperties, updateDeviceProperties } from '../../src/editor/properties'
import { getSymbol } from '../../src/editor/symbolCatalog'
import { memoryStorage } from '../fixtures/draftStorage'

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
    expect(devicePortIds(device)).toEqual(kind === 'currentTransformer' || kind === 'lineTermination' ? ['top', 'bottom'] : ['top'])
    expect(resolvePort(doc, { deviceId: kind, portId: 'bottom' }))
      .toEqual(kind === 'currentTransformer' ? { x: 2, y: 5.1 } : kind === 'lineTermination' ? { x: 2, y: 9.7 } : null)
  })

  it('renders the current transformer with two side strokes and ports at its top and bottom', () => {
    const device = create('currentTransformer')
    const html = renderToStaticMarkup(<svg><DeviceGlyph device={device} /></svg>)
    expect(html).toContain('cx="20" cy="40.5" r="10.5"')
    expect(html).toContain('d="M20 30v21"')
    expect(html).toContain('d="M29.8 36.75h7.45 M29.8 44.25h7.45"')
  })

  it('preserves a manually routed connection at the fractional lower port', () => {
    const doc = addPaletteDevice(addPaletteDevice(emptyDocument(), create('currentTransformer')), create('lineTermination'))
    const connected = { ...doc, connections: [{
      id: 'wire', from: { deviceId: 'currentTransformer', portId: 'bottom' },
      to: { deviceId: 'lineTermination', portId: 'top' },
      route: { mode: 'manual' as const, via: [{ x: 4, y: 5.1 }] },
    }] }
    expect(parseDocument(connected)).toEqual(connected)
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
    const storage = memoryStorage()
    const draft = createDraftStore(() => storage)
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
      const entry = paletteEntries.find(item => item.kind === kind)
      expect(entry && i18n.t(`palette:${getSymbol(entry.symbol).nameKey}`)).toBe(labels[kind])
    }
  })
})
