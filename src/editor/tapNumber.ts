import { nearbyPorts } from './connectionTarget'
import { MAX_TAP_NUMBER_LENGTH, resolvePort, withConnectionNames, withTransformerVoltages, type Document, type Point, type PortRef } from './model'

export function findTapAt(doc: Document, point: Point, radius: number):
  | { kind: 'none' } | { kind: 'ambiguous' } | { kind: 'match'; ref: PortRef } {
  const candidates = nearbyPorts(doc, point, radius).filter(ref =>
    doc.devices.some(device => device.id === ref.deviceId && device.kind === 'busbar')).map(ref => {
    const position = resolvePort(doc, ref)!
    return { ref, distance: Math.hypot(position.x - point.x, position.y - point.y) }
  }).sort((a, b) => a.distance - b.distance)
  if (!candidates.length) return { kind: 'none' }
  if (candidates.length > 1 && Math.abs(candidates[0].distance - candidates[1].distance) < 1e-9) return { kind: 'ambiguous' }
  return { kind: 'match', ref: candidates[0].ref }
}

export function setTapNumber(doc: Document, deviceId: string, tapId: string, value: string): Document {
  if (value.length > MAX_TAP_NUMBER_LENGTH || /[\r\n]/.test(value)) throw new Error('Invalid tap number')
  const device = doc.devices.find(item => item.id === deviceId)
  const tap = device?.kind === 'busbar' ? device.taps.find(item => item.id === tapId) : undefined
  if (!tap) return doc
  const number = value.trim() ? value : undefined
  if (tap.number === number || (!tap.number && !number)) return doc
  const upgraded = withConnectionNames(withTransformerVoltages(doc))
  return {
    ...upgraded, schemaVersion: '1.8',
    devices: upgraded.devices.map(item => item.id !== deviceId || item.kind !== 'busbar' ? item : {
      ...item, taps: item.taps.map(current => {
        if (current.id !== tapId) return current
        const { number: _number, ...rest } = current
        return number === undefined ? rest : { ...rest, number }
      }),
    }),
  }
}
