import { voltages } from './voltage'
import type { Voltage } from './voltage'

export type PaletteKind = 'busbar' | 'breaker' | 'transformer' | 'disconnector' |
  'automaticBreaker' | 'earthingSwitch' | 'separator' | 'carriage' | 'carriage-repair' | 'carriage-test'
export type PaletteSelection = { kind: PaletteKind; voltageKv: Voltage }

const highVoltage: { kind: PaletteKind; index: number }[] = [
  { kind: 'busbar', index: 0 },
  { kind: 'breaker', index: 24 },
  { kind: 'carriage', index: 26 },
  { kind: 'carriage-repair', index: 28 },
  { kind: 'carriage-test', index: 29 },
  { kind: 'disconnector', index: 30 },
  { kind: 'separator', index: 35 },
  { kind: 'earthingSwitch', index: 32 },
]

export const paletteSections: Record<Voltage, { kind: PaletteKind; index: number }[]> = {
  110: highVoltage,
  10: [...highVoltage, { kind: 'transformer', index: 5 }],
  6: [...highVoltage, { kind: 'transformer', index: 5 }],
  0.4: [
    { kind: 'busbar', index: 0 },
    { kind: 'automaticBreaker', index: 37 },
    { kind: 'disconnector', index: 30 },
  ],
}

export function isPaletteSelection(value: unknown): value is PaletteSelection {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return voltages.some(voltage => voltage === item.voltageKv &&
    paletteSections[voltage].some(entry => entry.kind === item.kind))
}
