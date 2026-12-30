import { voltages } from './voltage'
import type { Voltage } from './voltage'
import { withTransformerVoltages, type Device, type Document, type Point } from './model'
import type { SymbolKey } from './symbolCatalog'

export const PALETTE_MIME = 'application/x-scheme-device'

export type PaletteKind = 'busbar' | 'breaker' | 'transformer' | 'disconnector' |
  'automaticBreaker' | 'earthingSwitch' | 'separator' | 'fuse' | 'surgeArrester' |
  'currentTransformer' | 'voltageTransformer' | 'lineTermination' | 'carriage' | 'carriage-repair' | 'carriage-test'
export type PaletteSelection = { kind: PaletteKind; voltageKv: Voltage }

export function paletteDevice({ kind, voltageKv }: PaletteSelection, position: Point, id: string): Device {
  const base = { id, name: '', position, voltageKv }
  if (kind === 'busbar') return { ...base, kind, length: 20, taps: [] }
  if (kind === 'transformer') return { ...base, kind, powerKva: null, secondaryVoltageKv: 0.4 }
  if (kind === 'surgeArrester' || kind === 'currentTransformer' || kind === 'voltageTransformer') return { ...base, kind }
  if (kind === 'lineTermination') return { ...base, kind, lineType: 'cable' }
  if (kind.startsWith('carriage')) return { ...base, kind: 'carriage', normalPosition: kind === 'carriage' ? 'closed' : 'open', carriagePosition: kind === 'carriage-repair' ? 'repair' : kind === 'carriage-test' ? 'test' : 'work' }
  const deviceKind = kind === 'disconnector' || kind === 'automaticBreaker' || kind === 'earthingSwitch' || kind === 'separator' || kind === 'fuse' ? kind : 'breaker'
  return { ...base, kind: deviceKind, normalPosition: deviceKind === 'earthingSwitch' ? 'open' : 'closed' }
}

export function addPaletteDevice(previous: Document, device: Device): Document {
  if (device.kind === 'fuse' || device.kind === 'surgeArrester' || device.kind === 'currentTransformer' ||
      device.kind === 'voltageTransformer' || device.kind === 'lineTermination' || previous.schemaVersion === '1.6' || previous.schemaVersion === '1.7' || previous.schemaVersion === '1.8')
    return withTransformerVoltages({ ...previous, schemaVersion: previous.schemaVersion === '1.8' ? '1.8' : previous.schemaVersion === '1.7' ? '1.7' : '1.6', devices: [...previous.devices, device] })
  if (device.kind === 'transformer' || previous.schemaVersion === '1.5')
    return withTransformerVoltages({ ...previous, devices: [...previous.devices, device] })
  return { ...previous, schemaVersion: previous.schemaVersion === '1.4' ? '1.4' : previous.schemaVersion === '1.3' ? '1.3' : device.voltageKv !== 10 || previous.schemaVersion === '1.2'
    ? '1.2' : device.kind === 'earthingSwitch' || device.kind === 'separator' ? '1.1' : previous.schemaVersion,
  devices: [...previous.devices, device] }
}

export const paletteEntries: { kind: PaletteKind; symbol: SymbolKey }[] = [
  { kind: 'busbar', symbol: 'symbols.busbar' },
  { kind: 'breaker', symbol: 'symbols.breakerClosed' },
  { kind: 'carriage', symbol: 'symbols.carriageClosed' },
  { kind: 'disconnector', symbol: 'symbols.disconnectorClosed' },
  { kind: 'separator', symbol: 'symbols.separatorClosed' },
  { kind: 'earthingSwitch', symbol: 'symbols.earthingSwitchOpen' },
  { kind: 'transformer', symbol: 'symbols.twoWindingTransformer' },
  { kind: 'automaticBreaker', symbol: 'symbols.automaticBreakerClosed' },
  { kind: 'fuse', symbol: 'symbols.fuse' },
  { kind: 'surgeArrester', symbol: 'symbols.surgeArrester' },
  { kind: 'currentTransformer', symbol: 'symbols.currentTransformer' },
  { kind: 'voltageTransformer', symbol: 'symbols.voltageTransformer' },
  { kind: 'lineTermination', symbol: 'symbols.cableTermination' },
]

export function isPaletteSelection(value: unknown): value is PaletteSelection {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return voltages.some(voltage => voltage === item.voltageKv) &&
    paletteEntries.some(entry => entry.kind === item.kind)
}
