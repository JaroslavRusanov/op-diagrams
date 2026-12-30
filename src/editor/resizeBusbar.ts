import type { Device } from './model'

export type Busbar = Extract<Device, { kind: 'busbar' }>
export type BusbarSide = 'left' | 'right'

export function busbarLengthBounds(bus: Busbar, side: BusbarSide): { min: number; max: number } {
  if (side === 'right') return { min: Math.max(4, ...bus.taps.map(tap => tap.offset)), max: 200 }
  const minShift = Math.max(bus.length - 200, -10000 - bus.position.x)
  const maxShift = Math.min(bus.length - 4, 10000 - bus.position.x, ...bus.taps.map(tap => tap.offset))
  return { min: bus.length - maxShift, max: bus.length - minShift }
}

export function resizeBusbar(original: Busbar, side: BusbarSide, delta: number): Busbar {
  const { min, max } = busbarLengthBounds(original, side)
  const length = Math.max(min, Math.min(max, original.length + (side === 'right' ? delta : -delta)))
  if (side === 'right') return { ...original, length }
  const shift = original.length - length
  return {
    ...original,
    position: { ...original.position, x: original.position.x + shift },
    length,
    taps: original.taps.map(tap => ({ ...tap, offset: tap.offset - shift })),
  }
}
