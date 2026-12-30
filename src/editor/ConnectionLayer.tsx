import type { PointerEvent } from 'react'
import { GRID } from './glyphGeometry'
import { isPowerLineConnection, portVoltage, type Document } from './model'
import { connectionRoute } from './connectionRouting'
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
    const points = connectionRoute(doc, connection).points
    if (points.length < 2) return null
    const color = selectedId === connection.id ? '#2563eb' : voltageColor(portVoltage(doc, connection.from))
    const width = (isPowerLineConnection(doc, connection) ? 4 : 2) + (selectedId === connection.id ? 2 : 0)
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
