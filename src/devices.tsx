import { Circle, Line, Rect, Text } from 'react-konva'
import { useTranslation } from 'react-i18next'
import type { BreakerDevice, BusbarDevice, Device, SwitchDevice } from './types'

// Цвета для состояний: зелёный — разомкнут, красный — замкнут
const OPEN_COLOR = '#16a34a'
const CLOSED_COLOR = '#dc2626'

const breakerPalette: Record<
  BreakerDevice['breakerType'],
  { body: string; stroke: string; labelKey: 'devices.breakerType.vacuum' | 'devices.breakerType.air' | 'devices.breakerType.sf6' }
> = {
  vacuum: { body: '#f59e0b', stroke: '#b45309', labelKey: 'devices.breakerType.vacuum' },
  air: { body: '#10b981', stroke: '#047857', labelKey: 'devices.breakerType.air' },
  sf6: { body: '#8b5cf6', stroke: '#6d28d9', labelKey: 'devices.breakerType.sf6' },
}

/** Отрисовка устройства в локальных координатах (0,0). Позиция задаётся Group-обёрткой. */
export function DeviceShape({ device }: { device: Device }) {
  switch (device.kind) {
    case 'busbar':
      return <BusbarShape device={device} />
    case 'switch':
      return <SwitchShape device={device} />
    case 'breaker':
      return <BreakerShape device={device} />
  }
}

function BusbarShape({ device }: { device: BusbarDevice }) {
  return (
    <Rect
      width={device.width}
      height={device.height}
      fill="#3b82f6"
      stroke="#1d4ed8"
      strokeWidth={1.5}
      cornerRadius={Math.min(device.height / 2, 6)}
      shadowColor="rgba(0,0,0,0.25)"
      shadowBlur={4}
      shadowOffsetY={2}
    />
  )
}

function SwitchShape({ device }: { device: SwitchDevice }) {
  const { t } = useTranslation('common')
  const { width, height, open } = device
  const leftX = 6
  const rightX = width - 6
  const cy = height / 2
  const endX = open ? width * 0.62 : rightX
  const endY = open ? -height * 0.45 : cy
  const active = open ? OPEN_COLOR : CLOSED_COLOR

  return (
    <>
      <Rect
        width={width}
        height={height}
        fill="#f8fafc"
        stroke="#cbd5e1"
        strokeWidth={1}
        cornerRadius={4}
      />
      <Circle x={leftX} y={cy} radius={4} fill="#334155" />
      <Circle x={rightX} y={cy} radius={4} fill="#334155" />
      <Line
        points={[leftX, cy, endX, endY]}
        stroke={active}
        strokeWidth={3}
        lineCap="round"
      />
      <Text
        x={0}
        y={height + 2}
        width={width}
        align="center"
        text={t(open ? 'devices.state.open' : 'devices.state.closed')}
        fontSize={10}
        fill="#64748b"
      />
    </>
  )
}

function BreakerShape({ device }: { device: BreakerDevice }) {
  const { t } = useTranslation('common')
  const { width, height, open, breakerType } = device
  const palette = breakerPalette[breakerType]
  const cx = width / 2
  const topY = 9
  const bottomY = height - 9
  const endX = open ? width * 0.78 : cx
  const endY = open ? height * 0.5 : bottomY
  const active = open ? OPEN_COLOR : CLOSED_COLOR

  return (
    <>
      <Rect
        width={width}
        height={height}
        fill={palette.body}
        stroke={palette.stroke}
        strokeWidth={1.5}
        cornerRadius={8}
        shadowColor="rgba(0,0,0,0.25)"
        shadowBlur={5}
        shadowOffsetY={2}
      />
      <Circle
        x={cx}
        y={topY}
        radius={5}
        fill="#e2e8f0"
        stroke={palette.stroke}
        strokeWidth={1}
      />
      <Circle
        x={cx}
        y={bottomY}
        radius={5}
        fill="#e2e8f0"
        stroke={palette.stroke}
        strokeWidth={1}
      />
      <Line
        points={[cx, topY, endX, endY]}
        stroke={active}
        strokeWidth={3}
        lineCap="round"
      />
      <Text
        x={0}
        y={height - 20}
        width={width}
        align="center"
        text={t(palette.labelKey)}
        fontSize={10}
        fill="#ffffff"
      />
    </>
  )
}
