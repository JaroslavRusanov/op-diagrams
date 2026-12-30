import i18n from '../i18n'
import { isVoltage } from './voltage'
import { CURRENT_TRANSFORMER_RADIUS, GRID, LINE_TERMINATION_BOTTOM } from './glyphGeometry'
import type { Voltage } from './voltage'

export type Point = { x: number; y: number }
export const MAX_ROUTE_POINTS = 200
export type PortRef = { deviceId: string; portId: string }
export const MAX_TAP_NUMBER_LENGTH = 20
type Base = { id: string; name: string; position: Point; voltageKv: Voltage }
export type Device =
  | (Base & { kind: 'busbar'; length: number; taps: { id: string; offset: number; automatic?: true; number?: string }[] })
  | (Base & { kind: 'breaker'; normalPosition: 'open' | 'closed' })
  | (Base & { kind: 'fuse'; normalPosition: 'open' | 'closed' })
  | (Base & { kind: 'disconnector'; normalPosition: 'open' | 'closed' })
  | (Base & { kind: 'automaticBreaker'; normalPosition: 'open' | 'closed' })
  | (Base & { kind: 'earthingSwitch'; normalPosition: 'open' | 'closed' })
  | (Base & { kind: 'separator'; normalPosition: 'open' | 'closed' })
  | (Base & { kind: 'carriage'; normalPosition: 'open' | 'closed'; carriagePosition: 'work' | 'repair' | 'test' })
  | (Base & { kind: 'transformer'; powerKva?: number | null; secondaryVoltageKv?: Voltage })
  | (Base & { kind: 'surgeArrester' | 'currentTransformer' | 'voltageTransformer' })
  | (Base & { kind: 'lineTermination'; lineType: 'cable' | 'overhead' })
export type Connection = {
  id: string
  name?: string
  from: PortRef
  to: PortRef
  route: { mode: 'auto' } | { mode: 'manual'; via: Point[] }
}
export type Document = { schemaVersion: '1.0' | '1.1' | '1.2' | '1.3' | '1.4' | '1.5' | '1.6' | '1.7' | '1.8'; id: string; name: string; devices: Device[]; connections: Connection[] }

export const emptyDocument = (): Document => ({ schemaVersion: '1.0', id: 'scheme', name: i18n.t('common:document.defaultName'), devices: [], connections: [] })

export function isPowerLineConnection(doc: Pick<Document, 'devices'>, connection: Pick<Connection, 'from' | 'to'>): boolean {
  const from = doc.devices.find(item => item.id === connection.from.deviceId)
  const to = doc.devices.find(item => item.id === connection.to.deviceId)
  return from?.kind === 'lineTermination' && to?.kind === 'lineTermination'
}

export function connectionName(doc: Pick<Document, 'devices'>, connection: Pick<Connection, 'from' | 'to'>): string {
  const from = doc.devices.find(item => item.id === connection.from.deviceId)
  const to = doc.devices.find(item => item.id === connection.to.deviceId)
  const label = (device: Device | undefined, ref: PortRef) => device?.name.trim() ? device.name : ref.deviceId
  const prefix = isPowerLineConnection(doc, connection) ? 'ЛЭП ' : ''
  return `${prefix}${label(from, connection.from)} --> ${label(to, connection.to)}`
}

export function withConnectionNames(doc: Document): Document {
  if (!doc.connections.length && doc.schemaVersion !== '1.7' && doc.schemaVersion !== '1.8') return doc
  return { ...withTransformerVoltages(doc), schemaVersion: doc.schemaVersion === '1.8' ? '1.8' : '1.7', connections: doc.connections.map(connection =>
    ({ ...connection, name: connectionName(doc, connection) })) }
}

export function isSwitch(device: Device): device is Extract<Device, { normalPosition: 'open' | 'closed' }> {
  return 'normalPosition' in device
}

export function devicePortIds(device: Device): string[] {
  if (device.kind === 'busbar') return device.taps.map(tap => tap.id)
  return device.kind === 'surgeArrester' || device.kind === 'voltageTransformer' ? ['top'] : ['top', 'bottom']
}

export function withTransformerVoltages(doc: Document): Document {
  return { ...doc, schemaVersion: doc.schemaVersion === '1.8' ? '1.8' : doc.schemaVersion === '1.7' ? '1.7' : doc.schemaVersion === '1.6' ? '1.6' : '1.5', devices: doc.devices.map(device =>
    device.kind === 'transformer' ? { ...device, secondaryVoltageKv: device.secondaryVoltageKv ?? 0.4 } : device) }
}

export function removeConnections(doc: Document, remove: (connection: Connection) => boolean): Document {
  const removed = doc.connections.filter(remove)
  const connections = doc.connections.filter(connection => !removed.includes(connection))
  const endpoints = removed.flatMap(connection => [connection.from, connection.to])
  return {
    ...doc, connections,
    devices: doc.devices.map(device => device.kind !== 'busbar' ? device : {
      ...device,
      taps: device.taps.filter(tap => !tap.automatic || !!tap.number?.trim() ||
        !endpoints.some(ref => ref.deviceId === device.id && ref.portId === tap.id) ||
        connections.some(connection => [connection.from, connection.to].some(ref => ref.deviceId === device.id && ref.portId === tap.id))),
    }),
  }
}

export function portPosition(device: Device, portId: string): Point | null {
  if (device.kind === 'busbar') {
    const tap = device.taps.find(item => item.id === portId)
    return tap ? { x: device.position.x + tap.offset, y: device.position.y } : null
  }
  if (portId !== 'top' && portId !== 'bottom') return null
  if (!devicePortIds(device).includes(portId)) return null
  if (device.kind === 'earthingSwitch') return { x: device.position.x - 3, y: device.position.y + (portId === 'top' ? -1 : 1) }
  if (device.kind === 'currentTransformer') return { x: device.position.x, y: device.position.y + (portId === 'bottom' ? 2 * CURRENT_TRANSFORMER_RADIUS / GRID : 0) }
  if (device.kind === 'lineTermination') return { x: device.position.x, y: device.position.y + (portId === 'bottom' ? LINE_TERMINATION_BOTTOM : 0) }
  return { x: device.position.x, y: device.position.y + (portId === 'bottom' ? (device.kind === 'transformer' ? 20 : 10) : 0) }
}

export function resolvePort(doc: Document, ref: PortRef): Point | null {
  const device = doc.devices.find(item => item.id === ref.deviceId)
  return device ? portPosition(device, ref.portId) : null
}

export function portVoltage(doc: Document, ref: PortRef): number | null {
  const device = doc.devices.find(item => item.id === ref.deviceId)
  if (!device || !portPosition(device, ref.portId)) return null
  return device.kind === 'transformer' && ref.portId === 'bottom' ? device.secondaryVoltageKv ?? 0.4 : device.voltageKv
}

function appendOrthogonal(points: Point[], target: Point) {
  const last = points[points.length - 1]
  if (last.x !== target.x && last.y !== target.y) points.push({ x: target.x, y: last.y })
  if (last.x !== target.x || last.y !== target.y) points.push(target)
}

export function routePoints(start: Point, end: Point, route: Connection['route']): Point[] {
  const points = [start]
  if (route.mode === 'manual') {
    for (const point of route.via) appendOrthogonal(points, point)
  }
  if (route.mode === 'auto' && start.x !== end.x && start.y !== end.y) {
    const middle = Math.round((start.y + end.y) / 2)
    appendOrthogonal(points, { x: start.x, y: middle })
    appendOrthogonal(points, { x: end.x, y: middle })
  }
  appendOrthogonal(points, end)
  return points
}

export function moveSegment(points: Point[], index: number, coordinate: number): Point[] {
  const a = points[index], b = points[index + 1]
  if (!a || !b || (a.x === b.x && a.y === b.y)) return points.slice(1, -1)
  const vertical = a.x === b.x
  const movedA = vertical ? { x: coordinate, y: a.y } : { x: a.x, y: coordinate }
  const movedB = vertical ? { x: coordinate, y: b.y } : { x: b.x, y: coordinate }
  const via = [...points.slice(1, index), movedA, movedB, ...points.slice(index + 2, -1)]
  const orthogonal = [points[0]]
  for (const point of via) appendOrthogonal(orthogonal, point)
  return orthogonal.slice(1)
}

const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const id = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 100
const text = (value: unknown): value is string => typeof value === 'string' && value.length <= 200
const integer = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && Math.abs(value) <= 10000
const point = (value: unknown): value is Point => object(value) && integer(value.x) && integer(value.y)
const routePoint = (value: unknown): value is Point => object(value) &&
  typeof value.x === 'number' && Number.isFinite(value.x) && Math.abs(value.x) <= 10000 &&
  typeof value.y === 'number' && Number.isFinite(value.y) && Math.abs(value.y) <= 10000
const ref = (value: unknown): value is PortRef => object(value) && id(value.deviceId) && id(value.portId)
const only = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).every(key => keys.includes(key))

export function parseDocument(value: unknown): Document {
  const fail = (): never => { throw new Error(i18n.t('errors:model.invalidDocument')) }
  if (!object(value) || !only(value, ['schemaVersion', 'id', 'name', 'devices', 'connections']) || (value.schemaVersion !== '1.0' && value.schemaVersion !== '1.1' && value.schemaVersion !== '1.2' && value.schemaVersion !== '1.3' && value.schemaVersion !== '1.4' && value.schemaVersion !== '1.5' && value.schemaVersion !== '1.6' && value.schemaVersion !== '1.7' && value.schemaVersion !== '1.8') || !id(value.id) || !text(value.name) ||
      !Array.isArray(value.devices) || value.devices.length > 1000 ||
      !Array.isArray(value.connections) || value.connections.length > 2000) return fail()
  const devices: Device[] = []
  const modern = value.schemaVersion === '1.5' || value.schemaVersion === '1.6' || value.schemaVersion === '1.7' || value.schemaVersion === '1.8'
  const latest = value.schemaVersion === '1.6' || value.schemaVersion === '1.7' || value.schemaVersion === '1.8'
  const namedConnections = value.schemaVersion === '1.7' || value.schemaVersion === '1.8'
  const ids = new Set<string>()
  for (const item of value.devices) {
    if (!object(item) || !only(item, ['id', 'name', 'position', 'voltageKv', 'kind', ...(item.kind === 'busbar' ? ['length', 'taps'] : item.kind === 'transformer' && modern ? ['powerKva', 'secondaryVoltageKv'] : item.kind === 'transformer' && value.schemaVersion === '1.4' ? ['powerKva'] : item.kind === 'carriage' ? ['normalPosition', 'carriagePosition'] : item.kind === 'lineTermination' ? ['lineType'] : ['breaker', 'disconnector', 'automaticBreaker', 'earthingSwitch', 'separator', 'fuse'].includes(String(item.kind)) ? ['normalPosition'] : [])]) ||
        !id(item.id) || ids.has(item.id) || !text(item.name) || !point(item.position) || !only(item.position, ['x', 'y']) ||
        !isVoltage(item.voltageKv) || ((value.schemaVersion === '1.0' || value.schemaVersion === '1.1') && item.voltageKv !== 10) ||
        (item.kind === 'transformer' && !modern && item.voltageKv !== 6 && item.voltageKv !== 10) ||
        (['fuse', 'surgeArrester', 'currentTransformer', 'voltageTransformer', 'lineTermination'].includes(String(item.kind)) && !latest)) return fail()
    ids.add(item.id)
    if (value.schemaVersion === '1.0' && (item.kind === 'earthingSwitch' || item.kind === 'separator')) return fail()
    const base = { id: item.id, name: item.name, position: item.position, voltageKv: item.voltageKv }
    if (item.kind === 'busbar') {
      if (!integer(item.length) || item.length < 4 || item.length > 200 || !Array.isArray(item.taps) || item.taps.length > 200) return fail()
      const taps: Extract<Device, { kind: 'busbar' }>['taps'] = []
      for (const tap of item.taps) {
        if (!object(tap) || !only(tap, value.schemaVersion === '1.8' ? ['id', 'offset', 'automatic', 'number'] : value.schemaVersion === '1.3' || value.schemaVersion === '1.4' || modern ? ['id', 'offset', 'automatic'] : ['id', 'offset']) ||
            ('number' in tap && (typeof tap.number !== 'string' || tap.number.length > MAX_TAP_NUMBER_LENGTH || /[\r\n]/.test(tap.number))) ||
            ('automatic' in tap && tap.automatic !== true) || !id(tap.id) || !integer(tap.offset) || tap.offset < 0 || tap.offset > item.length ||
            taps.some(existing => existing.id === tap.id || existing.offset === tap.offset)) return fail()
        taps.push({ id: tap.id, offset: tap.offset, ...(tap.automatic === true ? { automatic: true as const } : {}),
          ...(typeof tap.number === 'string' ? { number: tap.number } : {}) })
      }
      devices.push({ ...base, kind: 'busbar', length: item.length, taps })
    } else if (item.kind === 'breaker' && (item.normalPosition === 'open' || item.normalPosition === 'closed')) {
      devices.push({ ...base, kind: 'breaker', normalPosition: item.normalPosition })
    } else if ((item.kind === 'disconnector' || item.kind === 'automaticBreaker' || item.kind === 'earthingSwitch' || item.kind === 'separator' || item.kind === 'fuse') && (item.normalPosition === 'open' || item.normalPosition === 'closed')) {
      devices.push({ ...base, kind: item.kind, normalPosition: item.normalPosition })
    } else if (item.kind === 'carriage' && (item.normalPosition === 'open' || item.normalPosition === 'closed') &&
        (item.carriagePosition === 'work' || ((item.carriagePosition === 'repair' || item.carriagePosition === 'test') && item.normalPosition === 'open'))) {
      devices.push({ ...base, kind: 'carriage', normalPosition: item.normalPosition, carriagePosition: item.carriagePosition })
    } else if (item.kind === 'transformer') {
      if (modern && !isVoltage(item.secondaryVoltageKv)) return fail()
      if ('powerKva' in item && item.powerKva !== null &&
          (typeof item.powerKva !== 'number' || !Number.isFinite(item.powerKva) || item.powerKva <= 0)) return fail()
      devices.push({ ...base, kind: 'transformer', powerKva: (item.powerKva ?? null) as number | null,
        ...(modern ? { secondaryVoltageKv: item.secondaryVoltageKv as Voltage } : {}) })
    } else if (item.kind === 'surgeArrester' || item.kind === 'currentTransformer' || item.kind === 'voltageTransformer') {
      devices.push({ ...base, kind: item.kind })
    } else if (item.kind === 'lineTermination' && (item.lineType === 'cable' || item.lineType === 'overhead')) {
      devices.push({ ...base, kind: item.kind, lineType: item.lineType })
    }
    else return fail()
  }
  const doc: Document = { schemaVersion: modern ? value.schemaVersion as Document['schemaVersion'] : devices.some(device => device.kind === 'transformer') ? '1.4' : value.schemaVersion as Document['schemaVersion'], id: value.id, name: value.name, devices, connections: [] }
  const usedPorts = new Set<string>()
  for (const item of value.connections) {
    if (!object(item) || !only(item, namedConnections ? ['id', 'name', 'from', 'to', 'route'] : ['id', 'from', 'to', 'route']) || (namedConnections && (typeof item.name !== 'string' || item.name.length > 409)) || !id(item.id) || ids.has(item.id) || !ref(item.from) || !ref(item.to) ||
        !only(item.from, ['deviceId', 'portId']) || !only(item.to, ['deviceId', 'portId']) || !object(item.route)) return fail()
    ids.add(item.id)
    const start = resolvePort(doc, item.from), end = resolvePort(doc, item.to)
    if (!start || !end || item.from.deviceId === item.to.deviceId || portVoltage(doc, item.from) !== portVoltage(doc, item.to)) return fail()
    for (const endpoint of [item.from, item.to]) {
      const key = JSON.stringify([endpoint.deviceId, endpoint.portId])
      if (usedPorts.has(key)) return fail()
      usedPorts.add(key)
    }
    let route: Connection['route']
    if (item.route.mode === 'auto' && only(item.route, ['mode'])) route = { mode: 'auto' }
    else if (item.route.mode === 'manual' && only(item.route, ['mode', 'via']) && Array.isArray(item.route.via) && item.route.via.length <= MAX_ROUTE_POINTS && item.route.via.every(p => routePoint(p) && only(p, ['x', 'y']))) {
      const via = item.route.via as Point[]
      if (via.some((p, index) => index > 0 && p.x !== via[index - 1].x && p.y !== via[index - 1].y)) return fail()
      route = { mode: 'manual', via }
    } else return fail()
    const connection = { id: item.id, from: { ...item.from }, to: { ...item.to }, route }
    doc.connections.push(namedConnections ? { ...connection, name: connectionName(doc, connection) } : connection)
  }
  return doc
}
