import { useStore } from 'zustand'
import { useTranslation } from 'react-i18next'
import type { StoreApi } from 'zustand'
import { DeviceGlyph } from './DeviceGlyph'
import { GRID, labelPosition } from './glyphGeometry'
import { isPowerLineConnection, portVoltage } from './model'
import { connectionRoute } from './connectionRouting'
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
import { tapNumberLayout } from './tapNumberLayout'

export default function SchemePreview({ draft, operational, role }: { draft: StoreApi<DraftStore>; operational: ReturnType<typeof createOperationalStore>; role: Role }) {
  const { t } = useTranslation('preview')
  const doc = useStore(draft, state => state.committed)
  const status = useStore(draft, state => state.status)
  const positions = useStore(operational, state => state.positions)
  const normalView = role === 'editor'
  const canEdit = role === 'dispatch' && can(role, 'toggleDevice')
  const jumps = lineJumps(doc)
  const crossingCheck = findCrossings(doc)
  const routeIssues = doc.connections.map(connection => connectionRoute(doc, connection).issue)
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
    coordinates.push(...connectionRoute(doc, connection).points.map(p => ({ x: p.x * GRID, y: p.y * GRID })))
  }
  for (const device of doc.devices) {
    if (device.kind !== 'busbar') continue
    const positions = tapNumberLayout(device)
    for (const tap of device.taps) {
      const position = positions.get(tap.id)
      if (!position || !tap.number) continue
      coordinates.push({ x: position.x + tap.number.length * 14, y: position.y - 14 })
    }
  }
  const minX = Math.min(0, ...coordinates.map(p => p.x))
  const minY = Math.min(0, ...coordinates.map(p => p.y))
  const maxX = Math.max(1100, ...coordinates.map(p => p.x))
  const maxY = Math.max(700, ...coordinates.map(p => p.y))
  return <>
    {normalView
      ? <p className="editor-warning">{t('warning.normal')}</p>
      : <p className="editor-warning">{t('warning.operational')}</p>}
    {canEdit && <p className="editor-hint">{t('hint.dispatch')}</p>}
    {(unresolved || crossingCheck.incomplete || jumps.incomplete) && <p className="editor-warning">{t('warning.crossings')}</p>}
    {routeIssues.some(issue => issue === 'blocked' || issue === 'limit') && <p className="editor-error" role="alert">{t('warning.routeBlocked')}</p>}
    {routeIssues.includes('manual') && <p className="editor-warning" role="alert">{t('warning.routeManual')}</p>}
    {(status === 'invalid' || status === 'unreadable') && <p className="editor-error" role="alert">{t('error.unavailable')}</p>}
    {!doc.devices.length ? <p>{t('empty')}</p> :
      <div className="scheme-preview">
        <svg viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role={canEdit ? 'group' : 'img'} aria-label={t('svgAria')}>
          {doc.connections.map(connection => {
            const route = connectionRoute(doc, connection)
            if (route.points.length < 2) return null
            const points = route.points.map(p => `${p.x * GRID},${p.y * GRID}`).join(' ')
            const width = isPowerLineConnection(doc, connection) ? 4 : 2
            return jumps.paths.has(connection.id)
              ? <path key={connection.id} d={jumps.paths.get(connection.id)} fill="none" stroke={voltageColor(portVoltage(doc, connection.from))} strokeWidth={width} />
              : <polyline key={connection.id} points={points} fill="none" stroke={voltageColor(portVoltage(doc, connection.from))} strokeWidth={width} />
          })}
          {doc.devices.map(device => {
            const label = labelPosition(device)
            const state = getOperationalPosition(positions, device.id) ?? 'unknown'
            const actionable = isSwitch(device)
            const x = device.position.x * GRID
            const y = device.position.y * GRID
            const stateLabel = state === 'unknown' && isSwitch(device)
              ? t('device.unknownNormal', {
                position: device.normalPosition === 'open' ? t('device.position.open') : t('device.position.closed'),
              })
              : `${t('device.simulationPosition', { position: state === 'open' ? t('device.position.open') : t('device.position.closed') })}${isSwitch(device) && state !== device.normalPosition ? t('device.differsFromNormal') : ''}`
            return <g key={device.id}><DeviceGlyph device={device} position={actionable && !normalView ? state : undefined} showNormalWhenUnknown showDeviation={!normalView} />
              {actionable && !normalView && <rect x={x - 20} y={y + 30} width="40" height="40" fill="transparent"
                role={canEdit ? 'button' : undefined} tabIndex={canEdit ? 0 : undefined}
                className="simulation-device"
                aria-label={t('device.aria', { name: device.name || device.kind, state: stateLabel })}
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
