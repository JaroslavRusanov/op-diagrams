import type { ReactNode } from 'react'
import type {
  Scene,
  SceneBoundary,
  SceneCable,
  SceneDevice,
  SceneText,
} from './types'
import { DeviceGlyph } from './Symbols'
import { INK, OWNER_RED, VOLTAGE_COLORS } from './colors'

const FONT = 'Arial, Helvetica, sans-serif'

function TextBlock({ t }: { t: SceneText }) {
  const lines = (Array.isArray(t.text) ? t.text : [t.text]).filter((line) => line !== '')
  if (lines.length === 0) return null
  const size = t.size ?? 9
  const lh = t.lineHeight ?? size * 1.25
  const anchor = t.anchor ?? 'start'
  const weight = t.weight
  const width = Math.max(...lines.map((line) => line.length)) * size * 0.56 + 8
  const height = lines.length * lh + 4

  let bgX = t.x - 4
  if (anchor === 'middle') bgX = t.x - width / 2
  if (anchor === 'end') bgX = t.x - width + 4

  const body = lines.map((line, index) => (
    <tspan key={index} x={0} dy={index === 0 ? 0 : lh}>
      {line}
    </tspan>
  ))

  const text = (
    <text
      x={0}
      y={0}
      fill={t.color ?? INK}
      fontFamily={FONT}
      fontSize={size}
      fontWeight={weight}
      textAnchor={anchor}
      style={{ whiteSpace: 'pre' }}
    >
      {body}
    </text>
  )

  if (t.rotate) {
    return (
      <g transform={`translate(${t.x} ${t.y}) rotate(${t.rotate})`}>
        {t.bg && (
          <rect
            x={anchor === 'start' ? -4 : anchor === 'middle' ? -width / 2 : -width + 4}
            y={-size}
            width={width}
            height={height}
            fill="#fff"
            stroke="none"
            opacity={0.92}
          />
        )}
        {text}
      </g>
    )
  }

  return (
    <g>
      {t.bg && <rect x={bgX} y={t.y - size} width={width} height={height} fill="#fff" opacity={0.92} />}
      <g transform={`translate(${t.x} ${t.y})`}>{text}</g>
    </g>
  )
}

function Cable({ cable }: { cable: SceneCable }) {
  const points = cable.points
  const color = VOLTAGE_COLORS[cable.voltage].source
  const width = cable.width ?? (cable.voltage === '6kV' ? 4 : 2.6)
  const polyline = points.map(([x, y]) => `${x},${y}`).join(' ')

  const arrows: ReactNode[] = []
  const addArrow = (tipX: number, tipY: number, fromX: number, fromY: number) => {
    const angle = Math.atan2(tipY - fromY, tipX - fromX)
    const size = 7
    const p1x = tipX - size * Math.cos(angle - 0.55)
    const p1y = tipY - size * Math.sin(angle - 0.55)
    const p2x = tipX - size * Math.cos(angle + 0.55)
    const p2y = tipY - size * Math.sin(angle + 0.55)
    arrows.push(
      <polygon
        key={`${tipX}-${tipY}`}
        points={`${tipX},${tipY} ${p1x},${p1y} ${p2x},${p2y}`}
        fill={color}
      />,
    )
  }

  if ((cable.arrow === 'end' || cable.arrow === 'both') && points.length > 1) {
    const [x2, y2] = points[points.length - 1]
    const [x1, y1] = points[points.length - 2]
    addArrow(x2, y2, x1, y1)
  }
  if ((cable.arrow === 'start' || cable.arrow === 'both') && points.length > 1) {
    const [x1, y1] = points[0]
    const [x2, y2] = points[1]
    addArrow(x1, y1, x2, y2)
  }

  return (
    <g>
      <polyline
        points={polyline}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {arrows}
      {cable.label && cable.labelX !== undefined && cable.labelY !== undefined && (
        <TextBlock
          t={{
            id: `${cable.id}-label`,
            x: cable.labelX,
            y: cable.labelY,
            text: cable.label,
            size: cable.labelSize ?? 8,
            rotate: cable.labelRotate,
            anchor: cable.labelAnchor ?? 'start',
            lineHeight: (cable.labelSize ?? 8) * 1.25,
          }}
        />
      )}
    </g>
  )
}

function Device({ device }: { device: SceneDevice }) {
  const side = device.labelSide ?? 'right'
  let lx = device.x + (device.labelDx ?? 16)
  let ly = device.y - 5
  let anchor: 'start' | 'middle' | 'end' = 'start'
  if (side === 'left') {
    lx = device.x - (device.labelDx ?? 16)
    anchor = 'end'
  } else if (side === 'top') {
    lx = device.x
    ly = device.y - 30
    anchor = 'middle'
  } else if (side === 'bottom') {
    lx = device.x
    ly = device.y + 36
    anchor = 'middle'
  }

  const lines = [device.label, device.sublabel, device.rating].filter(
    (line): line is string => Boolean(line),
  )

  return (
    <g>
      <DeviceGlyph device={device} />
      {lines.length > 0 && (
        <TextBlock
          t={{
            id: `${device.id}-label`,
            x: lx,
            y: ly,
            text: lines,
            size: device.variant === 'lv' ? 7.5 : 8.5,
            anchor,
            lineHeight: 9.5,
          }}
        />
      )}
    </g>
  )
}

function Boundary({ boundary }: { boundary: SceneBoundary }) {
  const midX = (boundary.x1 + boundary.x2) / 2
  const midY = (boundary.y1 + boundary.y2) / 2
  const aboveX = boundary.aboveX ?? midX
  const aboveY = boundary.aboveY ?? midY - 8
  const belowX = boundary.belowX ?? midX
  const belowY = boundary.belowY ?? midY + 16

  return (
    <g>
      <line
        x1={boundary.x1}
        y1={boundary.y1}
        x2={boundary.x2}
        y2={boundary.y2}
        stroke={OWNER_RED}
        strokeWidth={1.7}
        strokeDasharray="10 6"
      />
      {boundary.above && (
        <text
          x={aboveX}
          y={aboveY}
          fill={OWNER_RED}
          fontFamily={FONT}
          fontSize={11}
          fontWeight={600}
          textAnchor="middle"
          stroke="#fff"
          strokeWidth={3}
          paintOrder="stroke"
        >
          {boundary.above}
        </text>
      )}
      {boundary.below && (
        <text
          x={belowX}
          y={belowY}
          fill={OWNER_RED}
          fontFamily={FONT}
          fontSize={11}
          fontWeight={600}
          textAnchor="middle"
          stroke="#fff"
          strokeWidth={3}
          paintOrder="stroke"
        >
          {boundary.below}
        </text>
      )}
    </g>
  )
}

export function SchemeView({ scene }: { scene: Scene }) {
  return (
    <g>
      {scene.boxes.map((box) => (
        <g key={box.id}>
          <rect
            x={box.x}
            y={box.y}
            width={box.w}
            height={box.h}
            fill="none"
            stroke={INK}
            strokeWidth={1.5}
            strokeDasharray={box.dashed ? '9 6' : undefined}
          />
          {box.title && box.titleX !== undefined && box.titleY !== undefined && (
            <text
              x={box.titleX}
              y={box.titleY}
              fill={INK}
              fontFamily={FONT}
              fontSize={18}
              textAnchor="middle"
            >
              {box.title}
            </text>
          )}
        </g>
      ))}

      {scene.buses.map((bus) => (
        <g key={bus.id}>
          <line
            x1={bus.x1}
            y1={bus.y1}
            x2={bus.x2}
            y2={bus.y2}
            stroke={VOLTAGE_COLORS[bus.voltage].source}
            strokeWidth={bus.voltage === '6kV' ? 6 : 5}
            strokeLinecap="square"
          />
          {bus.label && bus.labelX !== undefined && bus.labelY !== undefined && (
            <TextBlock
              t={{
                id: `${bus.id}-label`,
                x: bus.labelX,
                y: bus.labelY,
                text: bus.label,
                size: 9,
              }}
            />
          )}
        </g>
      ))}

      {scene.cables.map((cable) => (
        <Cable key={cable.id} cable={cable} />
      ))}

      {scene.marks.map((mark) => {
        if (mark.kind === 'rect') {
          return (
            <rect
              key={mark.id}
              x={mark.x}
              y={mark.y}
              width={mark.w ?? 0}
              height={mark.h ?? 0}
              fill={mark.fill ?? 'none'}
              stroke={mark.stroke ?? INK}
              strokeWidth={mark.width ?? 1}
            />
          )
        }
        if (mark.kind === 'circle') {
          return (
            <circle
              key={mark.id}
              cx={mark.x}
              cy={mark.y}
              r={mark.r ?? 5}
              fill={mark.fill ?? 'none'}
              stroke={mark.stroke ?? INK}
              strokeWidth={mark.width ?? 1}
            />
          )
        }
        return (
          <line
            key={mark.id}
            x1={mark.x}
            y1={mark.y}
            x2={mark.x2 ?? mark.x}
            y2={mark.y2 ?? mark.y}
            stroke={mark.stroke ?? INK}
            strokeWidth={mark.width ?? 1}
          />
        )
      })}

      {scene.devices.map((device) => (
        <Device key={device.id} device={device} />
      ))}

      {scene.texts.map((text) => (
        <TextBlock key={text.id} t={text} />
      ))}

      {scene.boundaries.map((boundary) => (
        <Boundary key={boundary.id} boundary={boundary} />
      ))}
    </g>
  )
}
