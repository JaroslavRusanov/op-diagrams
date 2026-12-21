import { deviceBounds } from './marquee'
import { resolvePort, routePoints } from './model'
import type { Document, Point } from './model'
import { GRID } from './glyphGeometry'

type Segment = { id: string; index: number; a: Point; b: Point }
type Jump = { horizontal: Segment; vertical: Segment; point: Point }
const RADIUS = 0.5
const GAP = 0.35
const clearance = RADIUS + GAP
const betweenStrict = (n: number, a: number, b: number) => n > Math.min(a, b) + clearance && n < Math.max(a, b) - clearance
const overlaps = (a: { left: number; right: number; top: number; bottom: number }, b: typeof a) =>
  a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top
const bounds = (segment: Segment) => ({
  left: Math.min(segment.a.x, segment.b.x), right: Math.max(segment.a.x, segment.b.x),
  top: Math.min(segment.a.y, segment.b.y), bottom: Math.max(segment.a.y, segment.b.y),
})

export function lineJumps(doc: Document): { paths: Map<string, string>; crossings: Point[]; incomplete: boolean } {
  const segments: Segment[] = []
  const routes = new Map<string, Point[]>()
  for (const connection of doc.connections) {
    const from = resolvePort(doc, connection.from), to = resolvePort(doc, connection.to)
    if (!from || !to) continue
    const points = routePoints(from, to, connection.route)
    routes.set(connection.id, points)
    for (let i = 1; i < points.length; i++) {
      if (points[i - 1].x !== points[i].x || points[i - 1].y !== points[i].y) {
        segments.push({ id: connection.id, index: i, a: points[i - 1], b: points[i] })
      }
    }
  }
  if (segments.length > 800) return { paths: new Map(), crossings: [], incomplete: true }
  const jumps: Jump[] = []
  let candidates = 0
  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const a = segments[i], b = segments[j]
      if (a.id === b.id || (a.a.x === a.b.x) === (b.a.x === b.b.x)) continue
      const horizontal = a.a.y === a.b.y ? a : b
      const vertical = horizontal === a ? b : a
      const point = { x: vertical.a.x, y: horizontal.a.y }
      if (!betweenStrict(point.x, horizontal.a.x, horizontal.b.x) || !betweenStrict(point.y, vertical.a.y, vertical.b.y)) continue
      if (++candidates > 1000) return { paths: new Map(), crossings: [], incomplete: true }
      const area = { left: point.x - (2 * RADIUS + GAP), right: point.x + (2 * RADIUS + GAP),
        top: point.y - clearance, bottom: point.y + GAP }
      if (segments.some(segment => segment !== horizontal && segment !== vertical && overlaps(bounds(segment), area)) ||
          doc.devices.some(device => overlaps(deviceBounds(device), area))) continue
      jumps.push({ horizontal, vertical, point })
    }
  }
  const paths = new Map<string, string>()
  for (const [id, points] of routes) {
    if (!jumps.some(jump => jump.horizontal.id === id || jump.vertical.id === id) || !points.length) continue
    const position = (point: Point) => `${point.x * GRID} ${point.y * GRID}`
    const scaled = (value: number) => Math.round(value * GRID * 10000) / 10000
    let path = `M ${position(points[0])}`
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i]
      const relevant = jumps.filter(jump => (jump.horizontal.id === id && jump.horizontal.index === i) ||
        (jump.vertical.id === id && jump.vertical.index === i))
      const horizontal = a.y === b.y
      const direction = horizontal ? Math.sign(b.x - a.x) : Math.sign(b.y - a.y)
      relevant.sort((first, second) => direction * (horizontal
        ? first.point.x - second.point.x : first.point.y - second.point.y))
      for (const jump of relevant) {
        const { x, y } = jump.point
        if (horizontal) {
          path += ` L ${scaled(x - direction * RADIUS)} ${scaled(y)}`
          path += ` A ${RADIUS * GRID} ${RADIUS * GRID} 0 0 ${direction > 0 ? 1 : 0} ${scaled(x + direction * RADIUS)} ${scaled(y)}`
        } else {
          path += ` L ${scaled(x)} ${scaled(y - RADIUS - direction * GAP)}`
          path += ` M ${scaled(x)} ${scaled(y - RADIUS + direction * GAP)}`
        }
      }
      path += ` L ${position(b)}`
    }
    paths.set(id, path)
  }
  return { paths, crossings: jumps.map(jump => jump.point), incomplete: false }
}
