import type { Device, Point } from './model'
import { CURRENT_TRANSFORMER_RADIUS, CURRENT_TRANSFORMER_RIGHT, GRID, LINE_TERMINATION_BOTTOM } from './glyphGeometry'

export function selectionRect(start: Point, end: Point) {
  return { left: Math.min(start.x, end.x), right: Math.max(start.x, end.x),
    top: Math.min(start.y, end.y), bottom: Math.max(start.y, end.y) }
}

export function deviceBounds(device: Device) {
  const { x, y } = device.position
  if (device.kind === 'busbar') return { left: x, right: x + device.length, top: y - 0.6, bottom: y + 0.6 }
  if (device.kind === 'earthingSwitch') return { left: x - 3, right: x + 2.5, top: y - 1, bottom: y + 10 }
  if (device.kind === 'lineTermination') return { left: x - 2.5, right: x + 2.5, top: y, bottom: y + LINE_TERMINATION_BOTTOM }
  if (device.kind === 'currentTransformer') {
    const radius = CURRENT_TRANSFORMER_RADIUS / GRID
    return { left: x - radius, right: x + CURRENT_TRANSFORMER_RIGHT / GRID, top: y, bottom: y + 2 * radius }
  }
  const size = device.kind === 'transformer' ? 2 : 1
  return { left: x - 2.5 * size, right: x + 2.5 * size, top: y, bottom: y + 10 * size }
}

export function selectDevices(devices: Device[], start: Point, end: Point): string[] {
  const rect = selectionRect(start, end)
  return devices.filter(device => {
    const bounds = deviceBounds(device)
    return bounds.left <= rect.right && bounds.right >= rect.left && bounds.top <= rect.bottom && bounds.bottom >= rect.top
  }).map(device => device.id)
}
