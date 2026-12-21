export type Voltage = 110 | 10 | 6 | 0.4

export const voltages: Voltage[] = [110, 10, 6, 0.4]

export const voltageColors: Record<Voltage, string> = {
  110: '#0099FF',
  10: '#6600CC',
  6: '#006600',
  0.4: '#7F7F7F',
}

export function isVoltage(value: unknown): value is Voltage {
  return typeof value === 'number' && voltages.some(voltage => voltage === value)
}

export function voltageColor(value: number | null): string {
  return isVoltage(value) ? voltageColors[value] : '#64748B'
}
