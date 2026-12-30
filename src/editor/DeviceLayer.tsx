import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { DeviceGlyph } from './DeviceGlyph'
import { deviceLabels } from './deviceLabels'
import { GRID, labelPosition } from './glyphGeometry'
import { LabelLines } from './LabelLines'
import { LABEL_LINE_HEIGHT, labelLines } from './labelText'
import { devicePortIds, isSwitch, portPosition, type Device } from './model'
import { formatTransformerPower } from './power'
import { deviceBounds } from './marquee'
import { busbarLengthBounds, type BusbarSide } from './resizeBusbar'
import { TapNumberEditor } from './TapNumberEditor'
import { tapNumberLayout } from './tapNumberLayout'

type Props = {
  devices: Device[]
  selectedId: string | null
  selectedIds: string[]
  mode: 'select' | 'connect'
  zoom: number
  editing: { id: string; value: string } | null
  editingTap: { deviceId: string; tapId: string; value: string } | null
  onDevicePointerDown: (event: PointerEvent<SVGGElement>, device: Device) => void
  onResizePointerDown: (event: PointerEvent<SVGRectElement>, device: Extract<Device, { kind: 'busbar' }>, side: BusbarSide) => void
  onResizeKeyDown: (event: KeyboardEvent<SVGRectElement>, device: Extract<Device, { kind: 'busbar' }>, side: BusbarSide) => void
  onPortPointerDown: (event: PointerEvent<SVGCircleElement>, deviceId: string, portId: string) => void
  onLabelDoubleClick: (event: MouseEvent<SVGTextElement>, device: Device) => void
  onEditingChange: (value: string) => void
  onEditingCommit: () => void
  onEditingCancel: () => void
  onTapEditingChange: (value: string) => void
  onTapEditingCommit: () => void
  onTapEditingCancel: () => void
}

export function DeviceLayer({ devices, selectedId, selectedIds, mode, zoom, editing, editingTap,
  onDevicePointerDown, onResizePointerDown, onResizeKeyDown, onPortPointerDown, onLabelDoubleClick,
  onEditingChange, onEditingCommit, onEditingCancel, onTapEditingChange, onTapEditingCommit, onTapEditingCancel }: Props) {
  const { t } = useTranslation('editor')
  const { t: tPalette } = useTranslation('palette')
  return <>{devices.map(device => {
    const x = device.position.x * GRID, y = device.position.y * GRID
    const { x: labelX, y: labelY } = labelPosition(device)
    const size = device.kind === 'transformer' ? 2 : 1
    const bounds = deviceBounds(device)
    return <g key={device.id}>
      <g className="editor-device" data-device-id={device.id} onPointerDown={event => onDevicePointerDown(event, device)}>
        <DeviceGlyph device={device} />
        {device.kind === 'busbar' ? <>
          <rect x={x} y={y - 12} width={device.length * GRID} height="24" fill="transparent" />
        </> : <>
          <rect x={bounds.left * GRID} y={bounds.top * GRID} width={(bounds.right - bounds.left) * GRID} height={(bounds.bottom - bounds.top) * GRID} fill="transparent"
            role={isSwitch(device) ? 'button' : undefined}
            aria-label={isSwitch(device) ? t('device.normalPositionAria', {
              label: tPalette(deviceLabels[device.kind]),
              position: device.normalPosition === 'closed' ? t('device.position.closed') : t('device.position.open'),
            }) : undefined} />
        </>}
        {(selectedId === device.id || selectedIds.includes(device.id)) && <rect x={device.kind === 'busbar' ? x - 3 : bounds.left * GRID - 3 * size} y={device.kind === 'busbar' ? y - 9 : bounds.top * GRID - 3}
          width={device.kind === 'busbar' ? device.length * GRID + 6 : (bounds.right - bounds.left) * GRID + 6 * size} height={device.kind === 'busbar' ? 18 : (bounds.bottom - bounds.top) * GRID + 6}
          fill="none" stroke="#2563eb" strokeDasharray="4 3" pointerEvents="none" />}
      </g>
      {device.kind === 'busbar' && selectedId === device.id && (['left', 'right'] as const).map(side => {
        const bounds = busbarLengthBounds(device, side)
        return <rect key={side} x={x + (side === 'right' ? device.length * GRID : 0) - 5} y={y - 10} width="10" height="20"
          className="editor-resize-handle" role="slider" tabIndex={0} aria-orientation="horizontal"
          aria-valuemin={bounds.min} aria-valuemax={bounds.max} aria-valuenow={device.length}
          aria-valuetext={t('device.resizeBusLength', { value: device.length })}
          fill="#fff" stroke="#2563eb" style={{ cursor: 'ew-resize' }} aria-label={t(side === 'left' ? 'device.resizeBusLeft' : 'device.resizeBusRight')}
          onPointerDown={event => onResizePointerDown(event, device, side)}
          onKeyDown={event => onResizeKeyDown(event, device, side)} />
      })}
      {device.kind === 'busbar' && editingTap?.deviceId === device.id && (() => {
        const tap = device.taps.find(item => item.id === editingTap.tapId)
        const number = tap && tapNumberLayout(device).get(tap.id)
        return tap ? <TapNumberEditor x={x + tap.offset * GRID} y={number ? number.y + 10 : y} value={editingTap.value}
          onChange={onTapEditingChange} onCommit={onTapEditingCommit} onCancel={onTapEditingCancel} /> : null
      })()}
      {device.kind !== 'busbar' && mode === 'connect' && devicePortIds(device).map(portId => {
        const point = portPosition(device, portId)!
        return <circle key={portId} cx={point.x * GRID} cy={point.y * GRID} r={7 / zoom} fill="#fff" stroke="#2563eb" strokeWidth={2 / zoom}
          className="editor-port" aria-label={t('device.portAria', {
            label: tPalette(deviceLabels[device.kind]),
            side: portId === 'top' ? t('device.side.top') : t('device.side.bottom'),
          })}
          onPointerDown={event => onPortPointerDown(event, device.id, portId)} />
      })}
      {editing?.id === device.id ? <foreignObject x={device.kind === 'voltageTransformer' ? labelX - 100 : labelX} y={device.kind === 'voltageTransformer' ? labelY : labelY - 16} width="200" height="80">
        <textarea autoFocus aria-label={t('device.nameEditor')} maxLength={200} value={editing.value}
          onChange={event => onEditingChange(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); onEditingCommit() }
            else if (event.key === 'Escape') onEditingCancel()
          }}
          onBlur={onEditingCommit} />
      </foreignObject> : <text x={labelX} y={labelY} textAnchor={device.kind === 'voltageTransformer' ? 'middle' : undefined}
        dominantBaseline={device.kind === 'voltageTransformer' ? 'hanging' : undefined} className="editor-label"
        onDoubleClick={event => onLabelDoubleClick(event, device)}>
        <LabelLines value={device.name || t('device.emptyName')} x={labelX} />
      </text>}
      {device.kind === 'transformer' && device.powerKva != null && <text x={labelX} y={labelY + 18 + (labelLines(device.name).length - 1) * LABEL_LINE_HEIGHT} className="editor-label" pointerEvents="none">{formatTransformerPower(device.powerKva)}</text>}
    </g>
  })}</>
}
