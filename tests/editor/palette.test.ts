import { describe, expect, it } from 'vitest'
import { emptyDocument, parseDocument } from '../../src/editor/model'
import { addPaletteDevice, isPaletteSelection, paletteDevice, paletteEntries, type PaletteSelection } from '../../src/editor/palette'
import { voltages } from '../../src/editor/voltage'

describe('palette devices', () => {
  it('preserves initial equipment fields', () => {
    const make = (kind: PaletteSelection['kind']) => paletteDevice({ kind, voltageKv: 10 }, { x: 1, y: 2 }, 'id')
    expect(make('busbar')).toMatchObject({ length: 20, taps: [] })
    expect(make('transformer')).toMatchObject({ powerKva: null, secondaryVoltageKv: 0.4 })
    expect(make('earthingSwitch')).toMatchObject({ normalPosition: 'open' })
    expect(make('disconnector')).toMatchObject({ normalPosition: 'closed' })
    expect(make('carriage-repair')).toMatchObject({ normalPosition: 'open', carriagePosition: 'repair' })
    expect(make('carriage')).toMatchObject({ normalPosition: 'closed', carriagePosition: 'work' })
  })

  it('offers only the closed carriage in work position and keeps existing documents readable', () => {
    expect(paletteEntries.filter(entry => entry.kind.startsWith('carriage'))).toEqual([{ kind: 'carriage', symbol: 'symbols.carriageClosed' }])
    expect(isPaletteSelection({ kind: 'carriage', voltageKv: 10 })).toBe(true)
    for (const kind of ['carriage', 'carriage-repair', 'carriage-test'] as const) {
      if (kind !== 'carriage') expect(isPaletteSelection({ kind, voltageKv: 10 })).toBe(false)
      const doc = addPaletteDevice(emptyDocument(), deviceFor(kind, 10))
      expect(parseDocument(doc).devices[0]).toMatchObject({ kind: 'carriage' })
    }
    expect(paletteEntries.find(entry => entry.kind === 'earthingSwitch')?.symbol).toBe('symbols.earthingSwitchOpen')
  })

  it('selects the schema version without downgrading an existing document', () => {
    const base = emptyDocument()
    const device = (kind: PaletteSelection['kind'], voltageKv: PaletteSelection['voltageKv'] = 10) =>
      paletteDevice({ kind, voltageKv }, { x: 0, y: 0 }, kind)
    expect(addPaletteDevice(base, device('breaker')).schemaVersion).toBe('1.0')
    expect(addPaletteDevice(base, device('separator')).schemaVersion).toBe('1.1')
    expect(addPaletteDevice(base, device('breaker', 6)).schemaVersion).toBe('1.2')
    expect(addPaletteDevice(base, device('transformer')).schemaVersion).toBe('1.5')
    expect(addPaletteDevice({ ...base, schemaVersion: '1.3' }, device('breaker')).schemaVersion).toBe('1.3')
  })

  it('accepts each implemented palette entry at every voltage', () => {
    for (const voltageKv of voltages) for (const { kind } of paletteEntries) {
      expect(isPaletteSelection({ kind, voltageKv })).toBe(true)
      const doc = addPaletteDevice(emptyDocument(), deviceFor(kind, voltageKv))
      expect(parseDocument(doc).devices).toHaveLength(1)
    }
  })
})

function deviceFor(kind: PaletteSelection['kind'], voltageKv: PaletteSelection['voltageKv']) {
  return paletteDevice({ kind, voltageKv }, { x: 0, y: 0 }, kind)
}
