import type { PointerEvent } from 'react'
import { GRID } from './glyphGeometry'
import { portVoltage, resolvePort, routePoints, type Document } from './model'
import { voltageColor } from './voltage'

type Props = {
  doc: Document
  paths: Map<string, string>
  selectedId: string | null
  zoom: number
  onSegmentPointerDown: (event: PointerEvent<SVGLineElement>) => void
}

export function ConnectionLayer({ doc, paths, selectedId, zoom, onSegmentPointerDown }: Props) {
  return <>{doc.connections.map(connection => {
    const from = resolvePort(doc, connection.from), to = resolvePort(doc, connection.to)
    if (!from || !to) return null
    const points = routePoints(from, to, connection.route)
    const color = selectedId === connection.id ? '#2563eb' : voltageColor(portVoltage(doc, connection.from))
    const width = selectedId === connection.id ? 4 : 2
    return <g key={connection.id}>
      {paths.has(connection.id)
        ? <path d={paths.get(connection.id)} fill="none" stroke={color} strokeWidth={width} pointerEvents="none" />
        : <polyline points={points.map(p => `${p.x * GRID},${p.y * GRID}`).join(' ')} fill="none" stroke={color} strokeWidth={width} pointerEvents="none" />}
      {points.slice(0, -1).map((a, index) => {
        const b = points[index + 1]
        if (a.x === b.x && a.y === b.y) return null
        return <line key={index} x1={a.x * GRID} y1={a.y * GRID} x2={b.x * GRID} y2={b.y * GRID}
          stroke="transparent" strokeWidth={14 / zoom} className="editor-segment"
          onPointerDown={onSegmentPointerDown} />
      })}
    </g>
  })}</>
}
