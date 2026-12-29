import { GRID } from './glyphGeometry'
import type { Device } from './model'

export function tapNumberLayout(bus: Extract<Device, { kind: 'busbar' }>): Map<string, { x: number; y: number }> {
  const rows: number[] = []
  const result = new Map<string, { x: number; y: number }>()
  const taps = bus.taps.filter(tap => tap.number?.trim()).slice().sort((a, b) => a.offset - b.offset)
  for (const tap of taps) {
    const x = (bus.position.x + tap.offset) * GRID + 6
    let row = rows.findIndex(end => x >= end + 4)
    if (row < 0) row = rows.length
    rows[row] = x + tap.number!.length * 14
    result.set(tap.id, { x, y: bus.position.y * GRID - 10 - row * 16 })
  }
  return result
}
