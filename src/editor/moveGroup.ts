import type { Document, Point } from './model'

export function moveGroup(doc: Document, ids: string[], delta: Point): Document {
  const selected = new Set(ids)
  return {
    ...doc,
    devices: doc.devices.map(device => selected.has(device.id) ? {
      ...device, position: { x: device.position.x + delta.x, y: device.position.y + delta.y },
    } : device),
    connections: doc.connections.map(connection =>
      selected.has(connection.from.deviceId) && selected.has(connection.to.deviceId) && connection.route.mode === 'manual'
        ? { ...connection, route: { mode: 'manual', via: connection.route.via.map(point => ({ x: point.x + delta.x, y: point.y + delta.y })) } }
        : connection),
  }
}
