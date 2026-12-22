import type { Device, Point } from './model'

export function selectionRect(start: Point, end: Point) {
  return { left: Math.min(start.x, end.x), right: Math.max(start.x, end.x),
    top: Math.min(start.y, end.y), bottom: Math.max(start.y, end.y) }
}

export function deviceBounds(device: Device) {
  const { x, y } = device.position
  if (device.kind === 'busbar') return { left: x, right: x + device.length, top: y - 0.6, bottom: y + 0.6 }
  const size = device.kind === 'transformer' ? 2 : 1
  return { left: x - 2.5 * size, right: x + 2.5 * size, top: y, bottom: y + 10 * size }
}

export function selectDevices(devices: Device[], start: Point, end: Point): string[] {
  const rect = selectionRect(start, end)
  const fullyInside = end.x >= start.x
  return devices.filter(device => {
    const bounds = deviceBounds(device)
    return fullyInside
      ? bounds.left >= rect.left && bounds.right <= rect.right && bounds.top >= rect.top && bounds.bottom <= rect.bottom
      : bounds.left <= rect.right && bounds.right >= rect.left && bounds.top <= rect.bottom && bounds.bottom >= rect.top
  }).map(device => device.id)
}
