import { connectionRoute } from './connectionRouting'
import type { Document, Point } from './model'

export type SegmentHit = { id: string; index: number; points: Point[]; ambiguous: boolean }

export function hitSegments(doc: Document, point: Point, radius: number): SegmentHit[] {
  return doc.connections.flatMap(connection => {
    const points = connectionRoute(doc, connection).points
    const hits = points.flatMap((a, i) => {
      const b = points[i + 1]
      if (!b || (a.x === b.x && a.y === b.y)) return []
      const closestX = Math.max(Math.min(a.x, b.x), Math.min(point.x, Math.max(a.x, b.x)))
      const closestY = Math.max(Math.min(a.y, b.y), Math.min(point.y, Math.max(a.y, b.y)))
      const distance = Math.hypot(point.x - closestX, point.y - closestY)
      return distance <= radius ? [{ index: i, distance }] : []
    })
    hits.sort((a, b) => a.distance - b.distance)
    return !hits.length ? [] : [{ id: connection.id, index: hits[0].index, points,
      ambiguous: hits.length > 1 && Math.abs(hits[0].distance - hits[1].distance) < 1e-9 }]
  })
}
