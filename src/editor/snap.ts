import i18n from '../i18n'
import { connectionName, devicePortIds, portPosition, portVoltage } from './model'
import type { Device, Document, PortRef } from './model'

function ports(device: Device): string[] {
  return devicePortIds(device)
}

export type SnapResult =
  | { kind: 'none' }
  | { kind: 'blocked'; message: string }
  | { kind: 'match'; from: PortRef; to: PortRef; dx: number; dy: number }

export function findSnap(doc: Document, movedId: string, selectedPort?: string): SnapResult {
  const moved = doc.devices.find(device => device.id === movedId)
  if (!moved) return { kind: 'none' }
  const candidates: Extract<SnapResult, { kind: 'match' }>[] = []
  for (const fromId of ports(moved)) {
    if (selectedPort && fromId !== selectedPort) continue
    const from = { deviceId: moved.id, portId: fromId }
    const a = portPosition(moved, fromId)!
    for (const target of doc.devices) {
      if (target.id === movedId) continue
      for (const toId of ports(target)) {
        const b = portPosition(target, toId)!
        if (Math.hypot(a.x - b.x, a.y - b.y) <= 1) {
          candidates.push({ kind: 'match', from, to: { deviceId: target.id, portId: toId }, dx: b.x - a.x, dy: b.y - a.y })
        }
      }
    }
  }
  if (!candidates.length) return { kind: 'none' }
  if (candidates.length !== 1) return { kind: 'blocked', message: i18n.t('errors:snap.ambiguousCandidates') }
  const candidate = candidates[0]
  const occupied = (ref: PortRef) => doc.connections.some(c =>
    [c.from, c.to].some(p => p.deviceId === ref.deviceId && p.portId === ref.portId))
  if (occupied(candidate.from) || occupied(candidate.to)) return { kind: 'blocked', message: i18n.t('errors:snap.portOccupied') }
  const voltage = portVoltage(doc, candidate.from)
  if (voltage === null || voltage !== portVoltage(doc, candidate.to)) {
    return { kind: 'blocked', message: i18n.t('errors:snap.voltageMismatch') }
  }
  const shifted = { ...moved, position: { x: moved.position.x + candidate.dx, y: moved.position.y + candidate.dy } }
  let coincident = 0
  for (const fromId of ports(shifted)) {
    const a = portPosition(shifted, fromId)!
    for (const target of doc.devices) {
      if (target.id === movedId) continue
      for (const toId of ports(target)) {
        const b = portPosition(target, toId)!
        if (a.x === b.x && a.y === b.y) coincident++
      }
    }
  }
  if (coincident !== 1) return { kind: 'blocked', message: i18n.t('errors:snap.coincidentPorts') }
  return candidate
}

export function applySnap(doc: Document, snap: Extract<SnapResult, { kind: 'match' }>, id: string): Document {
  return {
    ...doc,
    devices: doc.devices.map(device => device.id === snap.from.deviceId
      ? { ...device, position: { x: device.position.x + snap.dx, y: device.position.y + snap.dy } }
      : device),
    connections: [...doc.connections, { id, from: snap.from, to: snap.to, route: { mode: 'auto' },
      ...(doc.schemaVersion === '1.7' || doc.schemaVersion === '1.8' ? { name: connectionName(doc, snap) } : {}) }],
  }
}
