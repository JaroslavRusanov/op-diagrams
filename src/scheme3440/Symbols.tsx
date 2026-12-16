import type { ReactNode } from 'react'
import type { DeviceState, SceneDevice } from './types'
import { INK, STATE_COLORS } from './colors'

const stateColor = (state: DeviceState | undefined) =>
  state === 'open' ? STATE_COLORS.open : STATE_COLORS.closed

const stroke = 1.7

function Breaker({ x, y, state }: { x: number; y: number; state?: DeviceState }) {
  const w = 18
  const h = 28
  const color = stateColor(state)
  return (
    <g>
      <line x1={x} y1={y - h / 2 - 9} x2={x} y2={y - h / 2} stroke={INK} strokeWidth={stroke} />
      <line x1={x} y1={y + h / 2} x2={x} y2={y + h / 2 + 9} stroke={INK} strokeWidth={stroke} />
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} fill="#fff" stroke={INK} strokeWidth={stroke} />
      {state === 'open' ? (
        <line x1={x - 5} y1={y + 8} x2={x + 5} y2={y - 8} stroke={color} strokeWidth={4} strokeLinecap="round" />
      ) : (
        <line x1={x} y1={y - h / 2 + 3} x2={x} y2={y + h / 2 - 3} stroke={color} strokeWidth={5.5} strokeLinecap="round" />
      )}
    </g>
  )
}

function LoadSwitch({ x, y, state }: { x: number; y: number; state?: DeviceState }) {
  const color = stateColor(state)
  return (
    <g>
      <line x1={x} y1={y - 24} x2={x} y2={y - 12} stroke={INK} strokeWidth={stroke} />
      <circle cx={x} cy={y - 10} r={3.2} fill="#fff" stroke={INK} strokeWidth={1.4} />
      {state === 'open' ? (
        <g>
          <circle cx={x} cy={y + 10} r={3.2} fill="#fff" stroke={INK} strokeWidth={1.4} />
          <line
            x1={x}
            y1={y - 7}
            x2={x + 12}
            y2={y + 8}
            stroke={color}
            strokeWidth={4.4}
            strokeLinecap="round"
          />
        </g>
      ) : (
        <rect
          x={x - 4.5}
          y={y - 9}
          width={9}
          height={22}
          fill={color}
          stroke={INK}
          strokeWidth={1.1}
        />
      )}
      <line x1={x} y1={y + 14} x2={x} y2={y + 24} stroke={INK} strokeWidth={stroke} />
    </g>
  )
}

function Disconnector({ x, y, state }: { x: number; y: number; state?: DeviceState }) {
  const color = stateColor(state)
  return (
    <g>
      <line x1={x} y1={y - 24} x2={x} y2={y - 12} stroke={INK} strokeWidth={stroke} />
      <circle cx={x} cy={y - 10} r={3.2} fill="#fff" stroke={INK} strokeWidth={1.4} />
      <circle cx={x} cy={y + 10} r={3.2} fill="#fff" stroke={INK} strokeWidth={1.4} />
      {state === 'open' ? (
        <line x1={x} y1={y - 8} x2={x + 11} y2={y + 7} stroke={color} strokeWidth={4} strokeLinecap="round" />
      ) : (
        <g>
          <line x1={x} y1={y - 8} x2={x} y2={y + 8} stroke={color} strokeWidth={5.5} strokeLinecap="round" />
          <line x1={x - 6} y1={y - 4} x2={x + 6} y2={y - 4} stroke={INK} strokeWidth={1.2} />
          <line x1={x - 6} y1={y + 4} x2={x + 6} y2={y + 4} stroke={INK} strokeWidth={1.2} />
        </g>
      )}
      <line x1={x} y1={y + 14} x2={x} y2={y + 24} stroke={INK} strokeWidth={stroke} />
    </g>
  )
}

function GroundSwitch({ x, y, state }: { x: number; y: number; state?: DeviceState }) {
  const color = stateColor(state)
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 6} stroke={INK} strokeWidth={1.5} />
      {state === 'closed' ? (
        <line x1={x} y1={y + 6} x2={x} y2={y + 14} stroke={color} strokeWidth={4} />
      ) : (
        <line x1={x} y1={y + 6} x2={x + 9} y2={y + 14} stroke={color} strokeWidth={3.5} strokeLinecap="round" />
      )}
      <line x1={x - 7} y1={y + 14} x2={x + 7} y2={y + 14} stroke={INK} strokeWidth={1.8} />
      <line x1={x - 4.5} y1={y + 18} x2={x + 4.5} y2={y + 18} stroke={INK} strokeWidth={1.6} />
      <line x1={x - 2} y1={y + 22} x2={x + 2} y2={y + 22} stroke={INK} strokeWidth={1.4} />
    </g>
  )
}

function Transformer({ x, y }: { x: number; y: number }) {
  const r = 16
  return (
    <g>
      <line x1={x} y1={y - 46} x2={x} y2={y - 29} stroke={INK} strokeWidth={stroke} />
      <line x1={x} y1={y + 29} x2={x} y2={y + 46} stroke={INK} strokeWidth={stroke} />
      <circle cx={x} cy={y - 10} r={r} fill="#fff" stroke={INK} strokeWidth={stroke} />
      <circle cx={x} cy={y + 10} r={r} fill="#fff" stroke={INK} strokeWidth={stroke} />
      <path d={`M ${x - 7} ${y - 5} L ${x + 7} ${y - 5} L ${x} ${y - 17} Z`} fill="none" stroke={INK} strokeWidth={1.3} />
      <path
        d={`M ${x} ${y + 3} L ${x} ${y + 15} M ${x} ${y + 15} L ${x - 7} ${y + 21} M ${x} ${y + 15} L ${x + 7} ${y + 21}`}
        fill="none"
        stroke={INK}
        strokeWidth={1.3}
      />
    </g>
  )
}

function CurrentTransformer({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <line x1={x} y1={y - 24} x2={x} y2={y + 24} stroke={INK} strokeWidth={stroke} />
      {[-13, 0, 13].map((dy) => (
        <g key={dy}>
          <circle cx={x} cy={y + dy} r={5.2} fill="#fff" stroke={INK} strokeWidth={1.5} />
          <line x1={x - 9} y1={y + dy} x2={x - 5} y2={y + dy} stroke={INK} strokeWidth={1.4} />
          <line x1={x + 5} y1={y + dy} x2={x + 9} y2={y + dy} stroke={INK} strokeWidth={1.4} />
        </g>
      ))}
    </g>
  )
}

function Arrester({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <line x1={x} y1={y} x2={x - 12} y2={y} stroke={INK} strokeWidth={1.6} />
      <rect x={x - 24} y={y - 11} width={12} height={22} fill="#fff" stroke={INK} strokeWidth={1.4} />
      <line x1={x - 22} y1={y + 7} x2={x - 14} y2={y - 7} stroke={INK} strokeWidth={1.3} />
      <line x1={x - 27} y1={y + 15} x2={x - 9} y2={y + 15} stroke={INK} strokeWidth={1.6} />
      <line x1={x - 24} y1={y + 18} x2={x - 12} y2={y + 18} stroke={INK} strokeWidth={1.4} />
      <line x1={x - 21} y1={y + 21} x2={x - 15} y2={y + 21} stroke={INK} strokeWidth={1.2} />
    </g>
  )
}

function BusSection({ x, y, state }: { x: number; y: number; state?: DeviceState }) {
  return (
    <g>
      <rect x={x - 9} y={y - 9} width={18} height={18} fill="#fff" stroke={INK} strokeWidth={1.6} />
      <line
        x1={x}
        y1={y - 6}
        x2={x}
        y2={y + 6}
        stroke={stateColor(state)}
        strokeWidth={4}
        strokeLinecap="round"
      />
    </g>
  )
}

export function DeviceGlyph({ device }: { device: SceneDevice }) {
  const { kind, x, y, state, orientation } = device
  let body: ReactNode = null
  switch (kind) {
    case 'breaker':
      body = <Breaker x={x} y={y} state={state} />
      break
    case 'loadSwitch':
    case 'sectionBreaker':
      body = <LoadSwitch x={x} y={y} state={state} />
      break
    case 'disconnector':
      body = <Disconnector x={x} y={y} state={state} />
      break
    case 'groundSwitch':
      body = <GroundSwitch x={x} y={y} state={state} />
      break
    case 'transformer':
      body = <Transformer x={x} y={y} />
      break
    case 'ct':
      body = <CurrentTransformer x={x} y={y} />
      break
    case 'arrester':
      body = <Arrester x={x} y={y} />
      break
    case 'busSection':
      body = <BusSection x={x} y={y} state={state} />
      break
  }
  if (orientation === 'horizontal') {
    return <g transform={`rotate(90 ${x} ${y})`}>{body}</g>
  }
  return <>{body}</>
}
