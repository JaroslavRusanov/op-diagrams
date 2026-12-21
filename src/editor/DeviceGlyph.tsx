import { AutomaticBreakerClosed, AutomaticBreakerOpen, BreakerClosed, BreakerOpen, CarriageClosed, CarriageOpen, CarriageRepair, CarriageTest, DisconnectorClosed, DisconnectorOpen, EarthingSwitchClosed, EarthingSwitchOpen, SeparatorClosed, SeparatorOpen, TwoWindingTransformer } from '../fragment/Symbols'
import type { Device } from './model'
import type { CSSProperties } from 'react'
import { voltageColors } from './voltage'

export const GRID = 10

export function DeviceGlyph({ device, position, showNormalWhenUnknown = false, showDeviation = false }: { device: Device; position?: 'open' | 'closed' | 'unknown'; showNormalWhenUnknown?: boolean; showDeviation?: boolean }) {
  const x = device.position.x * GRID
  const y = device.position.y * GRID
  if (device.kind === 'busbar') {
    return <>
      <rect x={x} y={y - 6} width={device.length * GRID} height="12" fill={voltageColors[device.voltageKv]} />
      {device.taps.map(tap => <circle key={tap.id} cx={x + tap.offset * GRID} cy={y} r="4" fill="white" />)}
    </>
  }
  const size = device.kind === 'transformer' ? 2 : 1
  const unknown = position === 'unknown'
  const state = device.kind === 'transformer' ? undefined : unknown && showNormalWhenUnknown ? device.normalPosition : position ?? device.normalPosition
  const indicatorColor = unknown ? (showNormalWhenUnknown ? '#64748b' : null) : state === 'closed' ? '#d50000' : state === 'open' ? '#008000' : null
  const indicator = { indicatorColor }
  return <g transform={`translate(${x - 50 * size} ${y}) scale(${size})`}
    style={{ '--symbol-primary': voltageColors[device.voltageKv] } as CSSProperties}>
    {device.kind === 'transformer' ? <><TwoWindingTransformer /><path d="M50 0V8" stroke={voltageColors[device.voltageKv]} strokeWidth="2" /><path d="M50 80V100" stroke={voltageColors[0.4]} strokeWidth="2" /></> : <>
      {device.kind === 'breaker' ? (state === 'closed' ? <BreakerClosed {...indicator} /> : <BreakerOpen {...indicator} />) :
        device.kind === 'disconnector' ? (state === 'closed' ? <DisconnectorClosed {...indicator} /> : <DisconnectorOpen {...indicator} />) :
        device.kind === 'automaticBreaker' ? (state === 'closed' ? <AutomaticBreakerClosed {...indicator} /> : <AutomaticBreakerOpen {...indicator} />) :
        device.kind === 'earthingSwitch' ? (state === 'closed' ? <EarthingSwitchClosed {...indicator} /> : <EarthingSwitchOpen {...indicator} />) :
        device.kind === 'separator' ? (state === 'closed' ? <SeparatorClosed {...indicator} /> : <SeparatorOpen {...indicator} />) :
        device.carriagePosition === 'repair' ? <CarriageRepair {...indicator} /> : device.carriagePosition === 'test' ? <CarriageTest {...indicator} /> :
        state === 'closed' ? <CarriageClosed {...indicator} /> : <CarriageOpen {...indicator} />}
      <path d={device.kind === 'earthingSwitch' ? 'M50 0V4' : 'M50 0V4 M50 96V100'} stroke={voltageColors[device.voltageKv]} strokeWidth="2" />
      {!unknown && showDeviation && position !== undefined && position !== device.normalPosition &&
        <text x="23" y="52" textAnchor="end" stroke="none" fill="#111" fontSize="18">?</text>}
    </>}
  </g>
}

export function labelPosition(device: Device) {
  const x = device.position.x * GRID
  const y = device.position.y * GRID
  return {
    x: device.kind === 'busbar' ? x + 4 : x + (device.kind === 'transformer' ? 60 : 30),
    y: device.kind === 'busbar' ? y - 10 : y + (device.kind === 'transformer' ? 105 : 55),
  }
}
