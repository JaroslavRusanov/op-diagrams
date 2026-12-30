import i18n from '../i18n'
import { connectionIssue, nearbyPorts, withPreviewTaps } from './connectionTarget'
import { connectionName, resolvePort, type Document, type Point, type PortRef } from './model'
import { connectionRoute } from './connectionRouting'

export type PendingTap = { deviceId: string; id: string; offset: number } | null

export function attachTap(current: Document, tap: NonNullable<PendingTap>): Document {
  return {
    ...current,
    devices: current.devices.map(device => device.id === tap.deviceId && device.kind === 'busbar'
      ? { ...device, taps: [...device.taps, { id: tap.id, offset: tap.offset, automatic: true }] }
      : device),
  }
}

export function prepareConnection(
  doc: Document, endpoint: PortRef, tap: PendingTap, pointer: Point, radius: number,
  from: PortRef | null, sourceTap: PendingTap, createConnectionId: () => string,
): { kind: 'error'; message: string } | { kind: 'pending' } | { kind: 'ready'; doc: Document } {
  let nextDoc = doc
  if (from && sourceTap) nextDoc = attachTap(nextDoc, sourceTap)
  if (tap) nextDoc = attachTap(nextDoc, tap)
  const atPointer = nearbyPorts(withPreviewTaps(nextDoc, pointer, radius), pointer, radius)
  if (atPointer.length > 1) return { kind: 'error', message: i18n.t('errors:connection.nearbyPorts') }
  if (atPointer.length !== 1 || atPointer[0].deviceId !== endpoint.deviceId || atPointer[0].portId !== endpoint.portId)
    return { kind: 'error', message: i18n.t('errors:connection.portNotFoundUnderPointer') }
  const occupied = nextDoc.connections.some(c => [c.from, c.to].some(p => p.deviceId === endpoint.deviceId && p.portId === endpoint.portId))
  if (occupied) return { kind: 'error', message: i18n.t('errors:connection.alreadyConnected') }
  if (!resolvePort(nextDoc, endpoint)) return { kind: 'error', message: i18n.t('errors:connection.portNotFound') }
  if (!from) return { kind: 'pending' }
  if (nextDoc.connections.some(c => [c.from, c.to].some(p => p.deviceId === from.deviceId && p.portId === from.portId)))
    return { kind: 'error', message: i18n.t('errors:connection.sourceAlreadyConnected') }
  if (from.deviceId === endpoint.deviceId) return { kind: 'error', message: i18n.t('errors:connection.sameDevice') }
  const issue = connectionIssue(nextDoc, from, endpoint)
  if (issue) return { kind: 'error', message: issue }
  const candidate = { id: createConnectionId(), from, to: endpoint, route: { mode: 'auto' as const },
    ...(nextDoc.schemaVersion === '1.7' || nextDoc.schemaVersion === '1.8' ? { name: connectionName(nextDoc, { from, to: endpoint }) } : {}) }
  const route = connectionRoute(nextDoc, candidate)
  if (route.issue) return { kind: 'error', message: i18n.t(route.issue === 'limit' ? 'errors:connection.routeLimit' : 'errors:connection.routeBlocked') }
  return { kind: 'ready', doc: {
    ...nextDoc, schemaVersion: (sourceTap || tap) && nextDoc.schemaVersion !== '1.4' && nextDoc.schemaVersion !== '1.5' && nextDoc.schemaVersion !== '1.6' && nextDoc.schemaVersion !== '1.7' && nextDoc.schemaVersion !== '1.8' ? '1.3' : nextDoc.schemaVersion,
    connections: [...nextDoc.connections, candidate],
  } }
}
