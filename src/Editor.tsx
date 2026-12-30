import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore, type StoreApi } from 'zustand'
import SymbolPalette from './fragment/SymbolPalette'
import { PALETTE_MIME, addPaletteDevice, isPaletteSelection, paletteDevice, type PaletteSelection } from './editor/palette'
import { createId } from './utils/id'
import { connectionName, removeConnections, resolvePort, type Device, type Document, type Point, type PortRef } from './editor/model'
import { connectionRoute, previewRoute } from './editor/connectionRouting'
import type { DraftStore } from './editor/draft'
import { DeviceGlyph } from './editor/DeviceGlyph'
import { GRID } from './editor/glyphGeometry'
import { can } from './roles'
import { useAppStore } from './store'
import { useEditorCamera } from './editor/useEditorCamera'
import { useEditorFiles } from './editor/useEditorFiles'
import { hitSegments } from './editor/hitTest'
import { connectionIssue, nearbyPorts, withPreviewTaps } from './editor/connectionTarget'
import { DeviceProperties } from './editor/DeviceProperties'
import { EditorMessages } from './editor/EditorMessages'
import { EditorToolbar } from './editor/EditorToolbar'
import { ConnectionLayer } from './editor/ConnectionLayer'
import { DeviceLayer } from './editor/DeviceLayer'
import { EditorCanvas } from './editor/EditorCanvas'
import { findCrossings } from './editor/crossings'
import { selectionRect } from './editor/marquee'
import { resizeBusbar, type BusbarSide } from './editor/resizeBusbar'
import { lineJumps } from './editor/lineJumps'
import { attachTap, prepareConnection, type PendingTap } from './editor/prepareConnection'
import { useGestureState } from './editor/useGestureState'
import { useEditorGestures } from './editor/useEditorGestures'
import { findTapAt, setTapNumber } from './editor/tapNumber'

function Editor({ active, draft }: { active: boolean; draft: StoreApi<DraftStore> }) {
  const { t } = useTranslation('editor')
  const { t: tErrors } = useTranslation('errors')
  const { doc, status, dirty, past, future, validationError } = useStore(draft)
  const setDoc = (update: Document | ((previous: Document) => Document)) => draft.getState().update(update)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [propertiesId, setPropertiesId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null)
  const [placement, setPlacement] = useState<PaletteSelection | null>(null)
  const [mode, setMode] = useState<'select' | 'connect'>('select')
  const [pending, setPending] = useState<PortRef | null>(null)
  const [pendingTap, setPendingTap] = useState<PendingTap>(null)
  const gesture = useGestureState()
  const { hover, setHover, hoverExact, setHoverExact, drag, marquee,
    spaceRef, panRef, lastPanRef, captureRef } = gesture
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null)
  const [editingTap, setEditingTap] = useState<{ deviceId: string; tapId: string; value: string } | null>(null)
  const [error, setError] = useState('')
  const activeRef = useRef(active)
  const { readFile, save } = useEditorFiles(status, dirty, setError)
  const { camera, setCamera, size, svgRef, contentRef, screenPoint, gridPoint, zoomCenter, fit } =
    useEditorCamera(active, () => !!editing || !!editingTap || captureRef.current !== null, !doc.devices.length && !doc.connections.length, setError)
  const selected = doc.devices.find(item => item.id === selectedId)
  const propertiesDevice = propertiesId === selectedId ? selected : undefined
  const crossingCheck = useMemo(() => findCrossings(doc), [doc])
  const jumps = useMemo(() => lineJumps(doc), [doc])
  const unresolvedCrossings = crossingCheck.crossings.filter(crossing => !jumps.crossings.some(point =>
    crossing.from.x === crossing.to.x && crossing.from.y === crossing.to.y &&
    point.x === crossing.from.x && point.y === crossing.from.y))

  useLayoutEffect(() => { activeRef.current = active }, [active])

  const add = ({ kind, voltageKv }: PaletteSelection, position: Point) => {
    const device = paletteDevice({ kind, voltageKv }, position, createId())
    setDoc(previous => addPaletteDevice(previous, device))
    setSelectedId(device.id)
    setSelectedIds([])
    setSelectedConnectionId(null)
    setError('')
  }
  const patchDevice = (id: string, update: (device: Device) => Device, preview = false) =>
    draft.getState().update(previous => ({ ...previous, devices: previous.devices.map(device => device.id === id ? update(device) : device) }), preview)

  const segmentPointerDown = (event: PointerEvent<SVGLineElement>) => {
    if (mode !== 'select') return
    event.stopPropagation()
    const exact = screenPoint(event.clientX, event.clientY)
    if (!exact) return
    const nearby = hitSegments(doc, { x: exact.x / GRID, y: exact.y / GRID }, 7 / (camera.zoom * GRID))
    if (nearby.length > 1 && !nearby.some(item => item.id === selectedConnectionId)) {
      setError(t('workspace.nearbyLines')); return
    }
    const chosen = nearby.length > 1 ? nearby.find(item => item.id === selectedConnectionId) : nearby[0]
    if (!chosen) return
    setSelectedId(null)
    setSelectedIds([])
    if (selectedConnectionId !== chosen.id) { setSelectedConnectionId(chosen.id); setError(''); return }
    if (chosen.ambiguous) { setError(t('workspace.nearbySegments')); return }
    const start = gridPoint(event.clientX, event.clientY)
    if (start) startDrag(event, { kind: 'segment', id: chosen.id, start, points: chosen.points, index: chosen.index })
  }
  const connect = (endpoint: PortRef, tap: PendingTap, pointer: Point, from = pending, sourceTap = pendingTap) => {
    const result = prepareConnection(doc, endpoint, tap, pointer, Math.min(1, 7 / (camera.zoom * GRID)), from, sourceTap, createId)
    if (result.kind === 'error') { setError(result.message); return }
    if (result.kind === 'pending') { setPending(endpoint); setPendingTap(tap); setError(''); return }
    setDoc(result.doc)
    setPending(null)
    setPendingTap(null)
    setError('')
  }
  const { startDrag, movePointer, pointerDownCapture, pointerUp, cancelPointer, cancelGesture, keyDown } = useEditorGestures({
    gesture, doc, draft, camera, setCamera, svgRef, mode, setMode, editing: !!editing || !!editingTap,
    placement, setPlacement, setPending, setPendingTap, setPropertiesId, setSelectedIds, setError,
    screenPoint, gridPoint, add, patchDevice, connect,
  })
  const cancelGestureRef = useRef(cancelGesture)
  useLayoutEffect(() => { cancelGestureRef.current = cancelGesture })
  useEffect(() => {
    if (!active) return
    return () => {
      cancelGestureRef.current()
      spaceRef.current = false
      if (!activeRef.current) {
        setPending(null); setPendingTap(null); setPlacement(null); setPropertiesId(null); setEditingTap(null)
      }
    }
  }, [active, spaceRef])
  const busPort = (point: Point, device: Extract<Device, { kind: 'busbar' }>) => {
    const offset = Math.max(0, Math.min(device.length, point.x - device.position.x))
    const existing = device.taps.find(item => item.offset === offset)
    const tap = existing ?? { id: createId(), offset }
    return { from: { deviceId: device.id, portId: tap.id }, tap: existing ? null : { deviceId: device.id, ...tap } }
  }
  const devicePointerDown = (event: PointerEvent<SVGGElement>, device: Device) => {
    if (event.button !== 0) return
    const start = gridPoint(event.clientX, event.clientY)
    if (mode === 'connect') {
      if (device.kind === 'busbar' && start) startDrag(event, { kind: 'wire', start, ...busPort(start, device) })
      return
    }
    setSelectedConnectionId(null)
    if (selectedIds.includes(device.id)) {
      if (start) startDrag(event, { kind: 'group', start, ids: selectedIds, original: draft.getState().committed, revision: draft.getState().revision })
    } else {
      setSelectedIds([])
      setSelectedId(device.id)
      if (start) startDrag(event, { kind: 'device', id: device.id, start, position: device.position })
    }
  }
  const resizePointerDown = (event: PointerEvent<SVGRectElement>, device: Extract<Device, { kind: 'busbar' }>, side: BusbarSide) => {
    const start = gridPoint(event.clientX, event.clientY)
    if (start) startDrag(event, { kind: 'resizeBus', id: device.id, start, side, original: device })
  }
  const resizeKeyDown = (event: KeyboardEvent<SVGRectElement>, device: Extract<Device, { kind: 'busbar' }>, side: BusbarSide) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault(); event.stopPropagation()
    if (!activeRef.current || !can(useAppStore.getState().role, 'editElement')) return
    const direction = event.key === 'ArrowRight' ? 1 : -1
    const lengthDelta = direction * (event.shiftKey ? 10 : 1)
    const delta = side === 'left' ? -lengthDelta : lengthDelta
    patchDevice(device.id, current => current.kind === 'busbar' ? resizeBusbar(current, side, delta) : current)
    setError('')
  }
  const portPointerDown = (event: PointerEvent<SVGCircleElement>, deviceId: string, portId: string) => {
    const start = gridPoint(event.clientX, event.clientY)
    if (start) startDrag(event, { kind: 'wire', start, from: { deviceId, portId }, tap: null })
  }
  const labelDoubleClick = (event: MouseEvent<SVGTextElement>, device: Device) => {
    event.stopPropagation()
    if (mode === 'select' && !placement && !spaceRef.current && !panRef.current && performance.now() - lastPanRef.current >= 600) {
      setEditing({ id: device.id, value: device.name })
    }
  }
  const commitLabel = () => {
    if (!editing) return
    patchDevice(editing.id, item => ({ ...item, name: editing.value }))
    setEditing(null)
  }
  const commitTapNumber = () => {
    if (!editingTap) return
    if (activeRef.current && can(useAppStore.getState().role, 'editElement')) {
      setDoc(previous => setTapNumber(previous, editingTap.deviceId, editingTap.tapId, editingTap.value))
    }
    setEditingTap(null)
  }
  const drop = (event: DragEvent<SVGSVGElement>) => {
    event.preventDefault()
    try {
      const selection: unknown = JSON.parse(event.dataTransfer.getData(PALETTE_MIME))
      const point = gridPoint(event.clientX, event.clientY)
      if (isPaletteSelection(selection) && point) { add(selection, point); setPlacement(null) }
    } catch {
      setError(t('workspace.paletteDropError'))
    }
  }
  const importFile = async (file: File) => {
    const revision = draft.getState().revision
    try {
      const next = await readFile(file)
      if (!activeRef.current || !can(useAppStore.getState().role, 'createElement') || draft.getState().revision !== revision) return
      if (draft.getState().dirty && !window.confirm(t('workspace.confirmImport'))) return
      if (!activeRef.current || !can(useAppStore.getState().role, 'createElement') || draft.getState().revision !== revision) return
      cancelGesture()
      draft.getState().replace(next); setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null); setPending(null); setPendingTap(null); setPlacement(null); setEditing(null); setEditingTap(null); setError('')
    } catch (reason) {
      setError(reason instanceof SyntaxError ? t('workspace.invalidJson') : reason instanceof Error ? reason.message : t('workspace.readJsonError'))
    }
  }
  const selectMode = () => { setMode('select'); setPending(null); setPendingTap(null); setPlacement(null); setEditingTap(null) }
  const connectMode = () => {
    setMode('connect'); setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null)
    setPending(null); setPendingTap(null); setPlacement(null); setEditingTap(null)
  }
  const history = (direction: 'undo' | 'redo') => {
    draft.getState()[direction]()
    setPending(null); setPendingTap(null); setPlacement(null); setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null); setEditingTap(null)
  }
  const reset = () => {
    if (!window.confirm(t('workspace.confirmReset'))) return
    if (!draft.getState().reset()) return
    cancelGesture()
    setPending(null); setPendingTap(null); setPlacement(null); setEditing(null); setEditingTap(null)
    setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null); setMode('select'); setError('')
  }
  const previewFrom = drag?.kind === 'wire' ? drag.from : pending
  const previewTap = drag?.kind === 'wire' ? drag.tap : pendingTap
  const connectionDoc = previewFrom && previewTap ? attachTap(doc, previewTap) : doc
  const pendingPoint = previewFrom && resolvePort(connectionDoc, previewFrom)
  const targetRadius = Math.min(1, 7 / (camera.zoom * GRID))
  const targetDoc = previewFrom && hoverExact ? withPreviewTaps(connectionDoc, hoverExact, targetRadius) : connectionDoc
  const nearby = previewFrom && hoverExact ? nearbyPorts(targetDoc, hoverExact, targetRadius) : []
  const candidate = nearby.length === 1 ? nearby[0] : null
  const candidateIssue = previewFrom && candidate ? connectionIssue(targetDoc, previewFrom, candidate) : null
  const targetPoint = candidate && !candidateIssue ? resolvePort(targetDoc, candidate) : null
  const previewEnd = targetPoint ?? (drag?.kind === 'wire' ? hover : null)
  const previewResult = previewFrom && pendingPoint && previewEnd
    ? previewRoute(targetDoc, previewFrom, previewEnd, targetPoint ? candidate : null) : null
  const preview = previewResult?.points ?? []
  const routeIssues = doc.connections.map(connection => ({ connection, issue: connectionRoute(doc, connection).issue }))
  const routeNames = (kind: 'manual' | 'auto') => routeIssues.filter(item =>
    kind === 'manual' ? item.issue === 'manual' : item.issue === 'blocked' || item.issue === 'limit')
    .map(item => connectionName(doc, item.connection)).slice(0, 3).join('; ')
  const previewIssue = targetPoint && previewResult?.issue
    ? tErrors(previewResult.issue === 'limit' ? 'connection.routeLimit' : 'connection.routeBlocked') : null
  const pointsText = (points: Point[]) => points.map(p => `${p.x * GRID},${p.y * GRID}`).join(' ')

  return <div className="editor-layout">
    <SymbolPalette onAdd={selection => {
      setPlacement(selection); setHover({
        x: Math.round((camera.x + size.width / (2 * camera.zoom)) / GRID),
        y: Math.round((camera.y + size.height / (2 * camera.zoom)) / GRID),
      }); setPending(null); setPendingTap(null); setMode('select')
      setError(''); svgRef.current?.focus()
    }} />
    <div className="editor-workspace">
      <EditorToolbar mode={mode} placing={!!placement} canUndo={!!past.length && !drag}
        canRedo={!!future.length && !drag} canReset={status !== 'invalid' && status !== 'unreadable'}
        zoom={camera.zoom} onSelect={selectMode} onConnect={connectMode}
        onUndo={() => history('undo')} onRedo={() => history('redo')} onSave={() => save(doc)}
        onImport={file => { void importFile(file) }} onReset={reset} onZoom={zoomCenter} onFit={fit} />
      <div className="canvas-container">
        <EditorCanvas svgRef={svgRef} camera={camera} size={size}
          onDragOver={event => { if (event.dataTransfer.types.includes(PALETTE_MIME)) event.preventDefault() }} onDrop={drop}
          onPointerDownCapture={pointerDownCapture}
          onPointerMove={movePointer} onPointerUp={pointerUp} onPointerCancel={cancelPointer}
          onPointerLeave={() => { setHover(null); setHoverExact(null) }}
          onLostPointerCapture={cancelPointer}
          onBlur={() => { spaceRef.current = false }}
          onKeyUp={event => { if (event.code === 'Space') spaceRef.current = false }}
          onKeyDown={keyDown}
          onDoubleClick={event => {
            if (placement || spaceRef.current || panRef.current ||
                performance.now() - lastPanRef.current < 600 || !active || !can(useAppStore.getState().role, 'editElement')) return
            if (mode === 'select') {
              const point = screenPoint(event.clientX, event.clientY)
              const target = point ? findTapAt(doc, { x: point.x / GRID, y: point.y / GRID }, Math.min(1, 7 / (camera.zoom * GRID))) : { kind: 'none' as const }
              if (target.kind === 'ambiguous') { setError(tErrors('connection.nearbyPorts')); return }
              if (target.kind === 'match') {
                const ref = target.ref
                const bus = doc.devices.find(device => device.id === ref.deviceId)
                const tap = bus?.kind === 'busbar' ? bus.taps.find(item => item.id === ref.portId) : undefined
                if (tap) {
                  setPropertiesId(null); setEditing(null); setSelectedId(ref.deviceId); setSelectedIds([]); setError('')
                  setEditingTap({ deviceId: ref.deviceId, tapId: ref.portId, value: tap.number ?? '' })
                  return
                }
              }
            }
            const hit = window.document.elementFromPoint(event.clientX, event.clientY)
            if (hit === event.currentTarget) { fit(); return }
            if (mode !== 'select') return
            const id = hit?.closest('.editor-device')?.getAttribute('data-device-id')
            if (!id || !doc.devices.some(device => device.id === id)) return
            setSelectedId(id); setSelectedIds([]); setSelectedConnectionId(null); setPropertiesId(id)
          }}
          onPointerDown={event => { if (event.button === 0 && event.target === event.currentTarget && mode === 'select') { setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null) } }}>
          <g ref={contentRef}>
          <ConnectionLayer doc={doc} paths={jumps.paths} selectedId={selectedConnectionId}
            zoom={camera.zoom} onSegmentPointerDown={segmentPointerDown} />
          {unresolvedCrossings.map((crossing, index) => crossing.from.x === crossing.to.x && crossing.from.y === crossing.to.y
            ? <circle key={index} cx={crossing.from.x * GRID} cy={crossing.from.y * GRID} r={8 / camera.zoom} fill="none" stroke="#f59e0b" strokeWidth={3 / camera.zoom} pointerEvents="none" />
            : <line key={index} x1={crossing.from.x * GRID} y1={crossing.from.y * GRID} x2={crossing.to.x * GRID} y2={crossing.to.y * GRID} stroke="#f59e0b" strokeWidth={6 / camera.zoom} opacity="0.7" pointerEvents="none" />)}
          {preview.length > 1 && <polyline points={pointsText(preview)} fill="none" stroke="#64748b" strokeWidth="2" strokeDasharray="5 4" pointerEvents="none" />}
          {targetPoint && <circle cx={targetPoint.x * GRID} cy={targetPoint.y * GRID} r={10 / camera.zoom} fill="none" stroke="#2563eb" strokeWidth={2 / camera.zoom} pointerEvents="none" />}
          <DeviceLayer devices={doc.devices} selectedId={selectedId} selectedIds={selectedIds}
            mode={mode} zoom={camera.zoom} editing={editing} editingTap={editingTap}
            onDevicePointerDown={devicePointerDown} onResizePointerDown={resizePointerDown} onResizeKeyDown={resizeKeyDown}
            onPortPointerDown={portPointerDown} onLabelDoubleClick={labelDoubleClick}
            onEditingChange={value => { if (editing) setEditing({ ...editing, value }) }}
            onEditingCommit={commitLabel} onEditingCancel={() => setEditing(null)}
            onTapEditingChange={value => { if (editingTap) setEditingTap({ ...editingTap, value }) }}
            onTapEditingCommit={commitTapNumber} onTapEditingCancel={() => setEditingTap(null)} />
          </g>
          {marquee && (() => {
            const rect = selectionRect(marquee.start, marquee.end)
            const color = '#16a34a'
            return <rect x={rect.left * GRID} y={rect.top * GRID} width={(rect.right - rect.left) * GRID} height={(rect.bottom - rect.top) * GRID}
              fill={color} fillOpacity="0.16" stroke={color} strokeWidth={1.5 / camera.zoom} strokeDasharray={`${5 / camera.zoom} ${3 / camera.zoom}`} pointerEvents="none" />
          })()}
          {placement && hover && <g opacity="0.5" pointerEvents="none" aria-label={t('workspace.placementPreview')}>
            <DeviceGlyph device={paletteDevice(placement, hover, 'placement-preview')} />
          </g>}
        </EditorCanvas>
        {active && propertiesDevice && <DeviceProperties selected={propertiesDevice} camera={camera} size={size}
          setDoc={setDoc} setError={setError}
          onClose={() => setPropertiesId(null)}
          onDelete={() => { setSelectedId(null); setPropertiesId(null); setPending(null) }} />}
      </div>
      <div className="toolbar">
        {doc.connections.length > 0 && <label>{t('workspace.selectedLine')} <select value={selectedConnectionId ?? ''} onChange={event => {
          setSelectedConnectionId(event.target.value || null); setSelectedId(null); setSelectedIds([]); setError('')
        }}>
          <option value="">{t('workspace.noLine')}</option>
          {doc.connections.map(connection => <option key={connection.id} value={connection.id}>{connectionName(doc, connection)}</option>)}
        </select></label>}
        {selectedConnectionId && doc.connections.some(item => item.id === selectedConnectionId) && <button type="button" className="danger" onClick={() => {
          setDoc(previous => removeConnections(previous, item => item.id === selectedConnectionId))
          setSelectedConnectionId(null)
        }}>{t('workspace.deleteLine')}</button>}
      </div>
      <EditorMessages status={status} validationError={validationError} discardInvalid={() => draft.getState().discardInvalid()}
        placement={!!placement} mode={mode} pending={pending} previewing={!!previewFrom && !!hoverExact}
        nearbyCount={nearby.length} candidateIssue={candidateIssue || previewIssue} targetAvailable={!!targetPoint && !previewIssue}
        incomplete={crossingCheck.incomplete || jumps.incomplete} unresolved={unresolvedCrossings.length > 0}
        blockedRoutes={routeNames('auto')} manualRoutes={routeNames('manual')}
        selectedCount={selectedIds.length} error={error} />
    </div>
  </div>
}

export default Editor
