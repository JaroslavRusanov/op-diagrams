import { useStore } from 'zustand'
import type { StoreApi } from 'zustand'
import { DeviceGlyph } from './DeviceGlyph'
import { GRID, labelPosition } from './glyphGeometry'
import { portVoltage, resolvePort, routePoints } from './model'
import type { DraftStore } from './draft'
import type { Role } from '../roles'
import { can } from '../roles'
import { getOperationalPosition, isSwitch } from './operationalStore'
import type { createOperationalStore } from './operationalStore'
import { voltageColor } from './voltage'
import { formatTransformerPower } from './power'
import { lineJumps } from './lineJumps'
import { findCrossings } from './crossings'
import { LabelLines } from './LabelLines'
import { labelLines, LABEL_LINE_HEIGHT } from './labelText'

export default function SchemePreview({ draft, operational, role }: { draft: StoreApi<DraftStore>; operational: ReturnType<typeof createOperationalStore>; role: Role }) {
  const doc = useStore(draft, state => state.committed)
  const status = useStore(draft, state => state.status)
  const positions = useStore(operational, state => state.positions)
  const normalView = role === 'editor'
  const canEdit = role === 'dispatch' && can(role, 'toggleDevice')
  const jumps = lineJumps(doc)
  const crossingCheck = findCrossings(doc)
  const unresolved = crossingCheck.crossings.some(crossing => !jumps.crossings.some(point =>
    crossing.from.x === crossing.to.x && crossing.from.y === crossing.to.y &&
    point.x === crossing.from.x && point.y === crossing.from.y))
  const coordinates = doc.devices.flatMap(device => {
    const x = device.position.x * GRID
    const y = device.position.y * GRID
    const label = labelPosition(device)
    const lines = labelLines(device.name)
    const labelWidth = Math.max(...lines.map(line => line.length), device.kind === 'transformer' ? formatTransformerPower(device.powerKva).length : 0) * 14
    return [{ x: device.kind === 'voltageTransformer' ? Math.min(x - 100, label.x - labelWidth / 2) : x - 100, y: y - 40 }, {
      x: Math.max(x + (device.kind === 'busbar' ? device.length * GRID : 160), label.x + labelWidth),
      y: Math.max(y + (device.kind === 'transformer' ? 230 : 130), label.y + lines.length * LABEL_LINE_HEIGHT + (device.kind === 'transformer' && device.powerKva != null ? 18 : 0)),
    }]
  })
  for (const connection of doc.connections) {
    const from = resolvePort(doc, connection.from)
    const to = resolvePort(doc, connection.to)
    if (from && to) coordinates.push(...routePoints(from, to, connection.route).map(p => ({ x: p.x * GRID, y: p.y * GRID })))
  }
  const minX = Math.min(0, ...coordinates.map(p => p.x))
  const minY = Math.min(0, ...coordinates.map(p => p.y))
  const maxX = Math.max(1100, ...coordinates.map(p => p.x))
  const maxY = Math.max(700, ...coordinates.map(p => p.y))
  return <>
    {normalView
      ? <p className="editor-warning">Нормальная схема — учебный черновик. Красный — «включён», зелёный — «отключён». Цвета — экранная индикация, не оформление по ГОСТ.</p>
      : <p className="editor-warning">Оперативное состояние — учебный режим: введённые вручную данные, не телеметрия. Не использовать для реальных оперативных переключений. После перезагрузки положения сбрасываются. Серый нож — нормальное положение, оперативное не подтверждено; «?» — заданное положение отличается от нормального. Красный — «включён», зелёный — «отключён». Цвета — экранная индикация, не оформление по ГОСТ.</p>}
    {canEdit && <p className="editor-hint">Двойной щелчок задаёт положение, противоположное отображаемому. Если оперативное положение не подтверждено, исходно отображается нормальное положение.</p>}
    {(unresolved || crossingCheck.incomplete || jumps.incomplete) && <p className="editor-warning">Не все пересечения линий оформлены однозначно; проверьте схему вручную.</p>}
    {(status === 'invalid' || status === 'unreadable') && <p className="editor-error" role="alert">Черновик недоступен или повреждён; показанная схема не является восстановленной.</p>}
    {!doc.devices.length ? <p>Схема пока не создана в этой вкладке.</p> :
      <div className="scheme-preview">
        <svg viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role={canEdit ? 'group' : 'img'} aria-label="Учебная схема из редактора">
          {doc.connections.map(connection => {
            const from = resolvePort(doc, connection.from)
            const to = resolvePort(doc, connection.to)
            if (!from || !to) return null
            const points = routePoints(from, to, connection.route).map(p => `${p.x * GRID},${p.y * GRID}`).join(' ')
            return jumps.paths.has(connection.id)
              ? <path key={connection.id} d={jumps.paths.get(connection.id)} fill="none" stroke={voltageColor(portVoltage(doc, connection.from))} strokeWidth="2" />
              : <polyline key={connection.id} points={points} fill="none" stroke={voltageColor(portVoltage(doc, connection.from))} strokeWidth="2" />
          })}
          {doc.devices.map(device => {
            const label = labelPosition(device)
            const state = getOperationalPosition(positions, device.id) ?? 'unknown'
            const actionable = isSwitch(device)
            const x = device.position.x * GRID
            const y = device.position.y * GRID
            return <g key={device.id}><DeviceGlyph device={device} position={actionable && !normalView ? state : undefined} showNormalWhenUnknown showDeviation={!normalView} />
              {actionable && !normalView && <rect x={x - 20} y={y + 30} width="40" height="40" fill="transparent"
                role={canEdit ? 'button' : undefined} tabIndex={canEdit ? 0 : undefined}
                className="simulation-device"
                aria-label={`${device.name || device.kind}: ${state === 'unknown' && isSwitch(device) ? `нормально ${device.normalPosition === 'open' ? 'отключён' : 'включён'}, оперативное положение не подтверждено` : `учебное положение ${state === 'open' ? 'отключён' : 'включён'}${isSwitch(device) && state !== device.normalPosition ? ', отличается от нормального' : ''}`}`}
                onDoubleClick={() => {
                  if (!canEdit) return
                  operational.getState().toggle(device.id)
                }}
                onKeyDown={event => {
                  if (!canEdit || (event.key !== 'Enter' && event.key !== ' ')) return
                  event.preventDefault()
                  operational.getState().toggle(device.id)
                }} />}
              {device.name && <text x={label.x} y={label.y} textAnchor={device.kind === 'voltageTransformer' ? 'middle' : undefined}
                dominantBaseline={device.kind === 'voltageTransformer' ? 'hanging' : undefined} className="scheme-preview-label"><LabelLines value={device.name} x={label.x} /></text>}
              {device.kind === 'transformer' && device.powerKva != null && <text x={label.x} y={label.y + 18 + (labelLines(device.name).length - 1) * LABEL_LINE_HEIGHT} className="scheme-preview-label">{formatTransformerPower(device.powerKva)}</text>}
            </g>
          })}
        </svg>
      </div>}
  </>
}
