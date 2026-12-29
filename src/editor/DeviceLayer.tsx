import type { MouseEvent, PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { DeviceGlyph } from './DeviceGlyph'
import { deviceLabels } from './deviceLabels'
import { GRID, labelPosition } from './glyphGeometry'
import { LabelLines } from './LabelLines'
import { LABEL_LINE_HEIGHT, labelLines } from './labelText'
import { devicePortIds, isSwitch, portPosition, type Device } from './model'
import { formatTransformerPower } from './power'
import { deviceBounds } from './marquee'

type Props = {
  devices: Device[]
  selectedId: string | null
  selectedIds: string[]
  mode: 'select' | 'connect'
  zoom: number
  editing: { id: string; value: string } | null
  onDevicePointerDown: (event: PointerEvent<SVGGElement>, device: Device) => void
  onResizePointerDown: (event: PointerEvent<SVGRectElement>, device: Extract<Device, { kind: 'busbar' }>) => void
  onPortPointerDown: (event: PointerEvent<SVGCircleElement>, deviceId: string, portId: string) => void
  onLabelDoubleClick: (event: MouseEvent<SVGTextElement>, device: Device) => void
  onEditingChange: (value: string) => void
  onEditingCommit: () => void
  onEditingCancel: () => void
}

export function DeviceLayer({ devices, selectedId, selectedIds, mode, zoom, editing,
  onDevicePointerDown, onResizePointerDown, onPortPointerDown, onLabelDoubleClick,
  onEditingChange, onEditingCommit, onEditingCancel }: Props) {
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
      {device.kind === 'busbar' && selectedId === device.id && <rect x={x + device.length * GRID - 5} y={y - 10} width="10" height="20"
        fill="#fff" stroke="#2563eb" style={{ cursor: 'ew-resize' }} aria-label={t('device.resizeBus')}
        onPointerDown={event => onResizePointerDown(event, device)} />}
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
