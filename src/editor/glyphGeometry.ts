import type { Device } from './model'

export const GRID = 10

export function labelPosition(device: Device) {
  const x = device.position.x * GRID
  const y = device.position.y * GRID
  return {
    x: device.kind === 'busbar' ? x + 4 : x + (device.kind === 'transformer' ? 60 : 30),
    y: device.kind === 'busbar' ? y - 10 : y + (device.kind === 'transformer' ? 105 : 55),
  }
}
