import type { Voltage } from './types'

// Соответствие цветов классам напряжения по origins/tableColor.rtf.
// В самом скане 6 кВ — тёмно-зелёный, 0,4 кВ — практически чёрный.
// Для отрисовки берём цвета источника, а нормативные значения храним рядом,
// чтобы схема оставалась проверяемой по таблице.

export interface ColorClass {
  voltage: Voltage
  label: string
  source: string
  gost: { name: string; rgb: [number, number, number] } | null
  sto: { name: string; rgb: [number, number, number] } | null
}

export const VOLTAGE_COLORS: Record<Voltage, ColorClass> = {
  '6kV': {
    voltage: '6kV',
    label: '6 кВ',
    source: '#004d00',
    gost: { name: 'тёмно-зелёный', rgb: [0, 102, 0] },
    sto: { name: 'светло-коричневый', rgb: [200, 150, 100] },
  },
  '0.4kV': {
    voltage: '0.4kV',
    label: 'до 1 кВ',
    source: '#1d1d1d',
    gost: null,
    sto: { name: 'серый', rgb: [190, 190, 190] },
  },
}

export const STATE_COLORS = {
  closed: '#cf0d0d',
  open: '#139b27',
} as const

export const INK = '#111111'
export const OWNER_RED = '#d00000'
export const MUTED = '#555555'
