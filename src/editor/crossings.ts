import { resolvePort, routePoints } from './model'
import type { Document, Point } from './model'

type Segment = { connectionId: string; index: number; a: Point; b: Point }
export type Crossing = { from: Point; to: Point }

const between = (value: number, a: number, b: number) => value >= Math.min(a, b) && value <= Math.max(a, b)

function intersection(first: Segment, second: Segment): Crossing | null {
  const { a, b } = first
  const { a: c, b: d } = second
  const vertical = a.x === b.x
  const otherVertical = c.x === d.x
  if (vertical !== otherVertical) {
    const v = vertical ? first : second
    const h = vertical ? second : first
    const point = { x: v.a.x, y: h.a.y }
    return between(point.y, v.a.y, v.b.y) && between(point.x, h.a.x, h.b.x) ? { from: point, to: point } : null
  }
  if (vertical ? a.x !== c.x : a.y !== c.y) return null
  const start = Math.max(Math.min(vertical ? a.y : a.x, vertical ? b.y : b.x), Math.min(vertical ? c.y : c.x, vertical ? d.y : d.x))
  const end = Math.min(Math.max(vertical ? a.y : a.x, vertical ? b.y : b.x), Math.max(vertical ? c.y : c.x, vertical ? d.y : d.x))
  if (start > end) return null
  return vertical
    ? { from: { x: a.x, y: start }, to: { x: a.x, y: end } }
    : { from: { x: start, y: a.y }, to: { x: end, y: a.y } }
}

export function findCrossings(doc: Document): { crossings: Crossing[]; incomplete: boolean } {
  const segments: Segment[] = []
  for (const connection of doc.connections) {
    const from = resolvePort(doc, connection.from), to = resolvePort(doc, connection.to)
    if (!from || !to) continue
    const points = routePoints(from, to, connection.route)
    for (let i = 1; i < points.length; i++) {
      if (points[i - 1].x !== points[i].x || points[i - 1].y !== points[i].y) {
        segments.push({ connectionId: connection.id, index: i, a: points[i - 1], b: points[i] })
      }
    }
  }
  if (segments.length > 800) return { crossings: [], incomplete: true }
  const crossings: Crossing[] = []
  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const crossing = intersection(segments[i], segments[j])
      if (crossing) {
        if (segments[i].connectionId === segments[j].connectionId && segments[j].index === segments[i].index + 1 &&
            crossing.from.x === crossing.to.x && crossing.from.y === crossing.to.y) continue
        crossings.push(crossing)
        if (crossings.length >= 1000) return { crossings, incomplete: true }
      }
    }
  }
  return { crossings, incomplete: false }
}
