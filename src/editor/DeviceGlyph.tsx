import { AutomaticBreakerClosed, AutomaticBreakerOpen, BreakerClosed, BreakerOpen, CableTermination, CarriageClosed, CarriageOpen, CarriageRepair, CarriageTest, DisconnectorClosed, DisconnectorOpen, EarthingSwitchClosed, EarthingSwitchOpen, Fuse, FuseOpen, SeparatorClosed, SeparatorOpen, SurgeArrester, TwoWindingTransformer, VoltageTransformer } from '../fragment/Symbols'
import { isSwitch, type Device } from './model'
import type { CSSProperties } from 'react'
import { voltageColors } from './voltage'
import { CURRENT_TRANSFORMER_RADIUS, CURRENT_TRANSFORMER_STROKE_LENGTH, CURRENT_TRANSFORMER_STROKE_OFFSET, CURRENT_TRANSFORMER_STROKE_X, GRID } from './glyphGeometry'
import { tapNumberLayout } from './tapNumberLayout'

export function DeviceGlyph({ device, position, showNormalWhenUnknown = false, showDeviation = false }: { device: Device; position?: 'open' | 'closed' | 'unknown'; showNormalWhenUnknown?: boolean; showDeviation?: boolean }) {
  const x = device.position.x * GRID
  const y = device.position.y * GRID
  if (device.kind === 'busbar') {
    const numberPositions = tapNumberLayout(device)
    return <>
      <rect x={x} y={y - 6} width={device.length * GRID} height="12" fill={voltageColors[device.voltageKv]} />
      {device.taps.map(tap => <circle key={tap.id} cx={x + tap.offset * GRID} cy={y} r="4" fill="white" />)}
      {device.taps.map(tap => {
        const point = numberPositions.get(tap.id)
        return point && <text key={`number-${tap.id}`} x={point.x} y={point.y} fill="#111" stroke="none"
          fontFamily="Arial, sans-serif" fontSize="13" pointerEvents="none">{tap.number}</text>
      })}
    </>
  }
  if (device.kind === 'currentTransformer') {
    const cy = y + CURRENT_TRANSFORMER_RADIUS
    return <g fill="none" stroke={voltageColors[device.voltageKv]} strokeWidth="2">
      <circle cx={x} cy={cy} r={CURRENT_TRANSFORMER_RADIUS} />
      <path d={`M${x} ${y}v${2 * CURRENT_TRANSFORMER_RADIUS}`} />
      <path d={`M${x + CURRENT_TRANSFORMER_STROKE_X} ${cy - CURRENT_TRANSFORMER_STROKE_OFFSET}h${CURRENT_TRANSFORMER_STROKE_LENGTH} M${x + CURRENT_TRANSFORMER_STROKE_X} ${cy + CURRENT_TRANSFORMER_STROKE_OFFSET}h${CURRENT_TRANSFORMER_STROKE_LENGTH}`} />
    </g>
  }
  const size = device.kind === 'transformer' ? 2 : 1
  const unknown = position === 'unknown'
  const state = isSwitch(device) ? unknown && showNormalWhenUnknown ? device.normalPosition : position ?? device.normalPosition : undefined
  const indicatorColor = unknown ? (showNormalWhenUnknown ? '#64748b' : null) : state === 'closed' ? '#d50000' : state === 'open' ? '#008000' : null
  const indicator = { indicatorColor }
  return <g transform={`translate(${x - 50 * size} ${y}) scale(${size})`}
    style={{ '--symbol-primary': voltageColors[device.voltageKv],
      ...(device.kind === 'transformer' ? { '--symbol-secondary': voltageColors[device.secondaryVoltageKv ?? 0.4] } : {}) } as CSSProperties}>
    {device.kind === 'transformer' ? <><TwoWindingTransformer /><path d="M50 0V8" stroke={voltageColors[device.voltageKv]} strokeWidth="2" /><path d="M50 80V100" stroke={voltageColors[device.secondaryVoltageKv ?? 0.4]} strokeWidth="2" /></> : !isSwitch(device) ? <>
      {device.kind === 'surgeArrester' ? <SurgeArrester /> :
        device.kind === 'voltageTransformer' ? <VoltageTransformer /> :
        device.kind === 'lineTermination' ? <CableTermination lineType={device.lineType} /> : null}
      <path d={device.kind === 'lineTermination' ? 'M50 0V8' : 'M50 0V4'}
        stroke={voltageColors[device.voltageKv]} strokeWidth="2" />
    </> : <>
      {device.kind === 'breaker' ? (state === 'closed' ? <BreakerClosed {...indicator} /> : <BreakerOpen {...indicator} />) :
        device.kind === 'disconnector' ? (state === 'closed' ? <DisconnectorClosed {...indicator} /> : <DisconnectorOpen {...indicator} />) :
        device.kind === 'automaticBreaker' ? (state === 'closed' ? <AutomaticBreakerClosed {...indicator} /> : <AutomaticBreakerOpen {...indicator} />) :
        device.kind === 'earthingSwitch' ? (state === 'closed' ? <EarthingSwitchClosed {...indicator} /> : <EarthingSwitchOpen {...indicator} />) :
        device.kind === 'separator' ? (state === 'closed' ? <SeparatorClosed {...indicator} /> : <SeparatorOpen {...indicator} />) :
        device.kind === 'fuse' ? (state === 'closed' ? <Fuse {...indicator} /> : state === 'open' ? <FuseOpen {...indicator} /> : null) :
        device.carriagePosition === 'repair' ? <CarriageRepair {...indicator} /> : device.carriagePosition === 'test' ? <CarriageTest {...indicator} /> :
        state === 'closed' ? <CarriageClosed {...indicator} /> : <CarriageOpen {...indicator} />}
      <path d={device.kind === 'earthingSwitch' ? 'M50 4V0H20 M20 -10V10' : 'M50 0V4 M50 96V100'} stroke={voltageColors[device.voltageKv]} strokeWidth="2" fill="none" />
      {!unknown && showDeviation && position !== undefined && position !== device.normalPosition &&
        <text x="23" y="52" textAnchor="end" stroke="none" fill="#111" fontSize="18">?</text>}
    </>}
  </g>
}

