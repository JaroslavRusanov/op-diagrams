import type { Device } from './model'

export const GRID = 10
export const CURRENT_TRANSFORMER_RADIUS = 10.5
export const CURRENT_TRANSFORMER_STROKE_X = 9.8
export const CURRENT_TRANSFORMER_STROKE_OFFSET = 3.75
export const CURRENT_TRANSFORMER_STROKE_LENGTH = 7.45
export const CURRENT_TRANSFORMER_RIGHT = CURRENT_TRANSFORMER_STROKE_X + CURRENT_TRANSFORMER_STROKE_LENGTH
export const LINE_TERMINATION_BOTTOM = 6.7

export function labelPosition(device: Device) {
  const x = device.position.x * GRID
  const y = device.position.y * GRID
  if (device.kind === 'currentTransformer') {
    return { x: x + CURRENT_TRANSFORMER_RIGHT + GRID, y: y + CURRENT_TRANSFORMER_RADIUS }
  }
  if (device.kind === 'voltageTransformer') {
    return { x, y: y + 8 * GRID }
  }
  return {
    x: device.kind === 'busbar' ? x + 4 : x + (device.kind === 'transformer' ? 60 : 30),
    y: device.kind === 'busbar' ? y - 10 : y + (device.kind === 'transformer' ? 105 : 55),
  }
}
