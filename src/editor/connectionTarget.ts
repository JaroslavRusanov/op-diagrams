import { portPosition, portVoltage, resolvePort } from './model'
import type { Document, Point, PortRef } from './model'

export function nearbyPorts(doc: Document, point: Point, radius: number): PortRef[] {
  return doc.devices.flatMap(device => {
    const ids = device.kind === 'busbar' ? device.taps.map(tap => tap.id) :
      device.kind === 'earthingSwitch' ? ['top'] : ['top', 'bottom']
    return ids.flatMap(portId => {
      const position = portPosition(device, portId)
      return position && Math.hypot(position.x - point.x, position.y - point.y) <= radius
        ? [{ deviceId: device.id, portId }] : []
    })
  })
}

export function withPreviewTaps(doc: Document, point: Point, radius: number): Document {
  return {
    ...doc,
    devices: doc.devices.map(device => {
      if (device.kind !== 'busbar') return device
      const offset = Math.round(point.x - device.position.x)
      if (offset < 0 || offset > device.length ||
          Math.hypot(device.position.x + offset - point.x, device.position.y - point.y) > radius ||
          device.taps.some(tap => tap.offset === offset)) return device
      let id = '__preview_tap__'
      while (device.taps.some(tap => tap.id === id)) id += '_'
      return { ...device, taps: [...device.taps, { id, offset }] }
    }),
  }
}

export function wireTarget(doc: Document, point: Point, radius: number):
  | { kind: 'port'; ref: PortRef }
  | { kind: 'tap'; deviceId: string; offset: number }
  | { kind: 'error'; message: string } {
  const preview = withPreviewTaps(doc, point, radius)
  const targets = nearbyPorts(preview, point, radius)
  if (targets.length !== 1) return { kind: 'error', message: targets.length
    ? 'Рядом несколько выводов: разнесите их и выберите нужный.'
    : 'Выберите вывод или отпайку на шине.' }
  const ref = targets[0]
  if (resolvePort(doc, ref)) return { kind: 'port', ref }
  const device = preview.devices.find(item => item.id === ref.deviceId)
  const tap = device?.kind === 'busbar' ? device.taps.find(item => item.id === ref.portId) : null
  return tap ? { kind: 'tap', deviceId: ref.deviceId, offset: tap.offset }
    : { kind: 'error', message: 'Вывод не найден.' }
}

export function connectionIssue(doc: Document, from: PortRef, to: PortRef): string | null {
  const occupied = doc.connections.some(c => [c.from, c.to].some(p => p.deviceId === to.deviceId && p.portId === to.portId))
  if (occupied) return 'Этот вывод уже подключён.'
  if (portVoltage(doc, from) === null || portVoltage(doc, to) === null) return 'Вывод не найден.'
  if (from.deviceId === to.deviceId) return 'Выберите вывод другого элемента.'
  if (portVoltage(doc, from) !== portVoltage(doc, to)) return 'Напряжения выводов не совпадают.'
  return null
}
