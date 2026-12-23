import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent } from 'react'
import { useStore, type StoreApi } from 'zustand'
import SymbolPalette from './fragment/SymbolPalette'
import { PALETTE_MIME, addPaletteDevice, isPaletteSelection, paletteDevice, type PaletteSelection } from './editor/palette'
import { createId } from './utils/id'
import { devicePortIds, isSwitch, moveSegment, portPosition, removeConnections, resolvePort, routePoints, type Device, type Document, type Point, type PortRef } from './editor/model'
import type { DraftStore } from './editor/draft'
import { DeviceGlyph } from './editor/DeviceGlyph'
import { GRID, labelPosition } from './editor/glyphGeometry'
import { can } from './roles'
import { useAppStore } from './store'
import { panCamera, type Camera } from './editor/camera'
import { useEditorCamera } from './editor/useEditorCamera'
import { useEditorFiles } from './editor/useEditorFiles'
import { hitSegments } from './editor/hitTest'
import { connectionIssue, nearbyPorts, wireTarget, withPreviewTaps } from './editor/connectionTarget'
import { DeviceProperties } from './editor/DeviceProperties'
import { EditorMessages } from './editor/EditorMessages'
import { EditorToolbar } from './editor/EditorToolbar'
import { ConnectionLayer } from './editor/ConnectionLayer'
import { deviceLabels as labels } from './editor/deviceLabels'
import { formatTransformerPower } from './editor/power'
import { findCrossings } from './editor/crossings'
import { selectDevices, selectionRect } from './editor/marquee'
import { moveGroup } from './editor/moveGroup'
import { lineJumps } from './editor/lineJumps'
import { LabelLines } from './editor/LabelLines'
import { labelLines, LABEL_LINE_HEIGHT } from './editor/labelText'
import { attachTap, prepareConnection, type PendingTap } from './editor/prepareConnection'

type Drag = { kind: 'device'; id: string; start: Point; position: Point } |
  { kind: 'group'; start: Point; ids: string[]; original: Document; revision: number } |
  { kind: 'wire'; start: Point; from: PortRef; tap: PendingTap } |
  { kind: 'segment'; id: string; start: Point; points: Point[]; index: number } |
  { kind: 'resizeBus'; id: string; start: Point; length: number }

function Editor({ active, draft }: { active: boolean; draft: StoreApi<DraftStore> }) {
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
  const [hover, setHover] = useState<Point | null>(null)
  const [hoverExact, setHoverExact] = useState<Point | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [marquee, setMarquee] = useState<{ start: Point; end: Point } | null>(null)
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null)
  const [error, setError] = useState('')
  const spaceRef = useRef(false)
  const marqueeRef = useRef<{ start: Point; end: Point; clientX: number; clientY: number; moved: boolean } | null>(null)
  const panRef = useRef<{ x: number; y: number; camera: Camera } | null>(null)
  const lastPanRef = useRef(-Infinity)
  const captureRef = useRef<number | null>(null)
  const movedRef = useRef(false)
  const activeRef = useRef(active)
  const { readFile, save } = useEditorFiles(status, dirty, setError)
  const { camera, setCamera, size, svgRef, contentRef, screenPoint, gridPoint, zoomCenter, fit } =
    useEditorCamera(active, !!editing || !!drag, panRef, marqueeRef, !doc.devices.length && !doc.connections.length, setError)
  const selected = doc.devices.find(item => item.id === selectedId)
  const propertiesDevice = propertiesId === selectedId ? selected : undefined
  const crossingCheck = useMemo(() => findCrossings(doc), [doc])
  const jumps = useMemo(() => lineJumps(doc), [doc])
  const unresolvedCrossings = crossingCheck.crossings.filter(crossing => !jumps.crossings.some(point =>
    crossing.from.x === crossing.to.x && crossing.from.y === crossing.to.y &&
    point.x === crossing.from.x && point.y === crossing.from.y))

  useLayoutEffect(() => { activeRef.current = active }, [active])

  useEffect(() => {
    if (!active) return
    return () => {
      draft.getState().cancelPreview()
      marqueeRef.current = null
      spaceRef.current = false
      panRef.current = null
      if (!activeRef.current) {
        setDrag(null)
        setMarquee(null)
        setPending(null)
        setPendingTap(null)
        setPlacement(null)
        setPropertiesId(null)
      }
    }
  }, [active, draft])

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

  const startDrag = (event: PointerEvent<SVGElement>, next: Drag) => {
    if ((mode !== 'select' && next.kind === 'segment') || event.button !== 0 || editing) return
    event.stopPropagation()
    movedRef.current = false
    if (next.kind === 'wire') {
      const exact = screenPoint(event.clientX, event.clientY)
      if (!exact) return
      const sourceDoc = next.tap ? attachTap(doc, next.tap) : doc
      const source = wireTarget(sourceDoc, { x: exact.x / GRID, y: exact.y / GRID }, Math.min(1, 7 / (camera.zoom * GRID)))
      if (source.kind !== 'port' || source.ref.deviceId !== next.from.deviceId || source.ref.portId !== next.from.portId) {
        setError(source.kind === 'error' ? source.message : 'Выберите исходный вывод.')
        return
      }
      svgRef.current?.focus({ preventScroll: true })
      setHover(next.start)
    }
    captureRef.current = event.pointerId
    svgRef.current?.setPointerCapture(event.pointerId)
    setDrag(next)
  }
  const movePointer = (event: PointerEvent<SVGSVGElement>) => {
    if (panRef.current) {
      if (event.clientX !== panRef.current.x || event.clientY !== panRef.current.y) lastPanRef.current = performance.now()
      setCamera(panCamera(panRef.current.camera, { x: event.clientX - panRef.current.x, y: event.clientY - panRef.current.y }))
      return
    }
    if (marqueeRef.current) {
      const point = screenPoint(event.clientX, event.clientY)
      if (!point) return
      const current = marqueeRef.current
      current.end = { x: point.x / GRID, y: point.y / GRID }
      if (Math.hypot(event.clientX - current.clientX, event.clientY - current.clientY) >= 4) {
        current.moved = true
        lastPanRef.current = performance.now()
      }
      setMarquee({ start: current.start, end: current.end })
      return
    }
    const point = gridPoint(event.clientX, event.clientY)
    if (!point) return
    const exact = screenPoint(event.clientX, event.clientY)
    setHoverExact(exact ? { x: exact.x / GRID, y: exact.y / GRID } : null)
    setHover(point)
    if (!drag) return
    if (point.x !== drag.start.x || point.y !== drag.start.y) movedRef.current = true
    if (drag.kind === 'group') {
      if (drag.revision !== draft.getState().revision) return
      draft.getState().update(moveGroup(drag.original, drag.ids, { x: point.x - drag.start.x, y: point.y - drag.start.y }), true)
    } else if (drag.kind === 'wire') {
      return
    } else if (drag.kind === 'device') {
      const position = { x: drag.position.x + point.x - drag.start.x, y: drag.position.y + point.y - drag.start.y }
      patchDevice(drag.id, device => ({ ...device, position }), true)
    } else if (drag.kind === 'resizeBus') {
      patchDevice(drag.id, device => device.kind === 'busbar' ? {
        ...device,
        length: Math.max(4, ...device.taps.map(tap => tap.offset), Math.min(200, drag.length + point.x - drag.start.x)),
      } : device, true)
    } else {
      const a = drag.points[drag.index], b = drag.points[drag.index + 1]
      const coordinate = a.x === b.x ? a.x + point.x - drag.start.x : a.y + point.y - drag.start.y
      const via = moveSegment(drag.points, drag.index, coordinate)
      draft.getState().update(previous => ({ ...previous, connections: previous.connections.map(connection =>
        connection.id === drag.id ? { ...connection, route: { mode: 'manual', via } } : connection) }), true)
    }
  }
  const segmentPointerDown = (event: PointerEvent<SVGLineElement>) => {
    if (mode !== 'select') return
    event.stopPropagation()
    const exact = screenPoint(event.clientX, event.clientY)
    if (!exact) return
    const nearby = hitSegments(doc, { x: exact.x / GRID, y: exact.y / GRID }, 7 / (camera.zoom * GRID))
    if (nearby.length > 1 && !nearby.some(item => item.id === selectedConnectionId)) {
      setError('Рядом несколько линий: выберите нужную в списке.'); return
    }
    const chosen = nearby.length > 1 ? nearby.find(item => item.id === selectedConnectionId) : nearby[0]
    if (!chosen) return
    setSelectedId(null)
    setSelectedIds([])
    if (selectedConnectionId !== chosen.id) { setSelectedConnectionId(chosen.id); setError(''); return }
    if (chosen.ambiguous) { setError('Рядом несколько сегментов: выберите точку дальше от излома.'); return }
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
  const busPort = (point: Point, device: Extract<Device, { kind: 'busbar' }>) => {
    const offset = Math.max(0, Math.min(device.length, point.x - device.position.x))
    const existing = device.taps.find(item => item.offset === offset)
    const tap = existing ?? { id: createId(), offset }
    return { from: { deviceId: device.id, portId: tap.id }, tap: existing ? null : { deviceId: device.id, ...tap } }
  }
  const drop = (event: DragEvent<SVGSVGElement>) => {
    event.preventDefault()
    try {
      const selection: unknown = JSON.parse(event.dataTransfer.getData(PALETTE_MIME))
      const point = gridPoint(event.clientX, event.clientY)
      if (isPaletteSelection(selection) && point) { add(selection, point); setPlacement(null) }
    } catch {
      setError('Не удалось добавить элемент из палитры.')
    }
  }
  const importFile = async (file: File) => {
    const revision = draft.getState().revision
    try {
      const next = await readFile(file)
      if (!activeRef.current || !can(useAppStore.getState().role, 'createElement') || draft.getState().revision !== revision) return
      if (draft.getState().dirty && !window.confirm('Заменить текущий черновик открываемой схемой?')) return
      if (!activeRef.current || !can(useAppStore.getState().role, 'createElement') || draft.getState().revision !== revision) return
      const pointerId = captureRef.current
      captureRef.current = null; panRef.current = null; marqueeRef.current = null
      if (pointerId !== null && svgRef.current?.hasPointerCapture(pointerId)) svgRef.current.releasePointerCapture(pointerId)
      draft.getState().cancelPreview(); setDrag(null); setMarquee(null)
      draft.getState().replace(next); setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null); setPending(null); setPendingTap(null); setPlacement(null); setEditing(null); setError('')
    } catch (reason) {
      setError(reason instanceof SyntaxError ? 'Файл не является корректным JSON.' : reason instanceof Error ? reason.message : 'Не удалось прочитать JSON.')
    }
  }
  const selectMode = () => { setMode('select'); setPending(null); setPendingTap(null); setPlacement(null) }
  const connectMode = () => {
    setMode('connect'); setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null)
    setPending(null); setPendingTap(null); setPlacement(null)
  }
  const history = (direction: 'undo' | 'redo') => {
    draft.getState()[direction]()
    setPending(null); setPendingTap(null); setPlacement(null); setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null)
  }
  const reset = () => {
    if (!window.confirm('Сбросить черновик и историю правок? Это действие нельзя отменить.')) return
    if (!draft.getState().reset()) return
    const pointerId = captureRef.current
    captureRef.current = null
    panRef.current = null
    if (pointerId !== null && svgRef.current?.hasPointerCapture(pointerId)) svgRef.current.releasePointerCapture(pointerId)
    marqueeRef.current = null; setMarquee(null)
    setDrag(null); setPending(null); setPendingTap(null); setPlacement(null); setEditing(null)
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
  const preview = pendingPoint && previewEnd ? routePoints(pendingPoint, previewEnd, { mode: 'auto' }) : []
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
        <svg ref={svgRef} className="editor-canvas" viewBox={`${camera.x} ${camera.y} ${size.width / camera.zoom} ${size.height / camera.zoom}`} tabIndex={0} aria-label="Поле редактора схемы"
          onDragOver={event => { if (event.dataTransfer.types.includes(PALETTE_MIME)) event.preventDefault() }} onDrop={drop}
          onPointerDownCapture={event => {
            if (drag || editing || marqueeRef.current || panRef.current) return
            if (event.button === 1 || (event.button === 0 && spaceRef.current)) {
              event.preventDefault(); event.stopPropagation()
              panRef.current = { x: event.clientX, y: event.clientY, camera }
              captureRef.current = event.pointerId
              svgRef.current?.setPointerCapture(event.pointerId)
            } else if (event.button !== 0) return
            else if (placement) {
              const point = gridPoint(event.clientX, event.clientY)
              event.stopPropagation()
              if (point) { add(placement, point); setPlacement(null); setHover(null) }
            } else if (mode === 'select' && event.target === event.currentTarget) {
              const point = screenPoint(event.clientX, event.clientY)
              if (!point) return
              const start = { x: point.x / GRID, y: point.y / GRID }
              marqueeRef.current = { start, end: start, clientX: event.clientX, clientY: event.clientY, moved: false }
              setMarquee({ start, end: start })
              captureRef.current = event.pointerId
              svgRef.current?.setPointerCapture(event.pointerId)
            }
          }}
          onPointerMove={movePointer} onPointerUp={event => {
            captureRef.current = null
            if (panRef.current) { panRef.current = null; return }
            if (marqueeRef.current) {
              const current = marqueeRef.current
              marqueeRef.current = null; setMarquee(null)
              if (current.moved) setSelectedIds(selectDevices(doc.devices, current.start, current.end))
              return
            }
            if (drag?.kind === 'wire') {
              const exact = screenPoint(event.clientX, event.clientY)
              if (exact) {
                const pointer = { x: exact.x / GRID, y: exact.y / GRID }
                if (!movedRef.current) connect(drag.from, drag.tap, pointer)
                else {
                  const sourceDoc = drag.tap ? attachTap(doc, drag.tap) : doc
                  const target = wireTarget(sourceDoc, pointer, Math.min(1, 7 / (camera.zoom * GRID)))
                  if (target.kind === 'error') setError(target.message)
                  else {
                    const tap = target.kind === 'tap' ? { deviceId: target.deviceId, id: createId(), offset: target.offset } : null
                    const endpoint = target.kind === 'port' ? target.ref : { deviceId: target.deviceId, portId: tap!.id }
                    connect(endpoint, tap, pointer, drag.from, drag.tap)
                  }
                }
              }
              setDrag(null)
              return
            }
            if (drag && movedRef.current) draft.getState().commitPreview()
            else draft.getState().cancelPreview()
            setDrag(null)
          }} onPointerCancel={() => { captureRef.current = null; panRef.current = null; marqueeRef.current = null; setMarquee(null); draft.getState().cancelPreview(); setDrag(null) }}
          onPointerLeave={() => { setHover(null); setHoverExact(null) }}
          onLostPointerCapture={() => { captureRef.current = null; panRef.current = null; marqueeRef.current = null; setMarquee(null); draft.getState().cancelPreview(); setDrag(null) }}
          onBlur={() => { spaceRef.current = false }}
          onKeyUp={event => { if (event.code === 'Space') spaceRef.current = false }}
          onKeyDown={event => {
            if (event.target !== event.currentTarget || editing) return
            if (event.code === 'Space') { event.preventDefault(); spaceRef.current = true }
            if (placement && hover && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
              event.preventDefault()
              const dx = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
              const dy = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
              setHover({ x: hover.x + dx, y: hover.y + dy })
            }
            if (placement && hover && event.key === 'Enter') {
              event.preventDefault(); add(placement, hover); setPlacement(null); setHover(null)
            }
            if (event.key === 'Escape') {
              const pointerId = captureRef.current
              panRef.current = null; captureRef.current = null
              marqueeRef.current = null; setMarquee(null)
              if (pointerId !== null && svgRef.current?.hasPointerCapture(pointerId)) svgRef.current.releasePointerCapture(pointerId)
              draft.getState().cancelPreview(); setDrag(null); setPending(null); setPendingTap(null); setPlacement(null); setMode('select'); setPropertiesId(null)
            }
          }}
          onDoubleClick={event => {
            if (placement || spaceRef.current || panRef.current ||
                performance.now() - lastPanRef.current < 600 || !active || !can(useAppStore.getState().role, 'editElement')) return
            const hit = window.document.elementFromPoint(event.clientX, event.clientY)
            if (hit === event.currentTarget) { fit(); return }
            if (mode !== 'select') return
            const id = hit?.closest('.editor-device')?.getAttribute('data-device-id')
            if (!id || !doc.devices.some(device => device.id === id)) return
            setSelectedId(id); setSelectedIds([]); setSelectedConnectionId(null); setPropertiesId(id)
          }}
          onPointerDown={event => { if (event.button === 0 && event.target === event.currentTarget && mode === 'select') { setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null) } }}>
          <defs><pattern id="editor-grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#e8edf3" strokeWidth="0.5" /></pattern></defs>
          <rect x={camera.x} y={camera.y} width={size.width / camera.zoom} height={size.height / camera.zoom} fill="url(#editor-grid)" pointerEvents="none" />
          <g ref={contentRef}>
          <ConnectionLayer doc={doc} paths={jumps.paths} selectedId={selectedConnectionId}
            zoom={camera.zoom} onSegmentPointerDown={segmentPointerDown} />
          {unresolvedCrossings.map((crossing, index) => crossing.from.x === crossing.to.x && crossing.from.y === crossing.to.y
            ? <circle key={index} cx={crossing.from.x * GRID} cy={crossing.from.y * GRID} r={8 / camera.zoom} fill="none" stroke="#f59e0b" strokeWidth={3 / camera.zoom} pointerEvents="none" />
            : <line key={index} x1={crossing.from.x * GRID} y1={crossing.from.y * GRID} x2={crossing.to.x * GRID} y2={crossing.to.y * GRID} stroke="#f59e0b" strokeWidth={6 / camera.zoom} opacity="0.7" pointerEvents="none" />)}
          {preview.length > 1 && <polyline points={pointsText(preview)} fill="none" stroke="#64748b" strokeWidth="2" strokeDasharray="5 4" pointerEvents="none" />}
          {targetPoint && <circle cx={targetPoint.x * GRID} cy={targetPoint.y * GRID} r={10 / camera.zoom} fill="none" stroke="#2563eb" strokeWidth={2 / camera.zoom} pointerEvents="none" />}
          {doc.devices.map(device => {
            const x = device.position.x * GRID, y = device.position.y * GRID
            const { x: labelX, y: labelY } = labelPosition(device)
            const size = device.kind === 'transformer' ? 2 : 1
            return <g key={device.id}>
              <g className="editor-device" data-device-id={device.id} onPointerDown={event => {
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
              }}>
                <DeviceGlyph device={device} />
                {device.kind === 'busbar' ? <>
                  <rect x={x} y={y - 12} width={device.length * GRID} height="24" fill="transparent" />
                </> : <>
                  <rect x={x - 25 * size} y={y} width={50 * size} height={100 * size} fill="transparent"
                    role={isSwitch(device) ? 'button' : undefined}
                    aria-label={isSwitch(device) ? `${labels[device.kind]}: нормальное положение ${device.normalPosition === 'closed' ? 'включён' : 'отключён'}` : undefined} />
                </>}
                {(selectedId === device.id || selectedIds.includes(device.id)) && <rect x={device.kind === 'busbar' ? x - 3 : x - 28 * size} y={device.kind === 'busbar' ? y - 9 : y - 3}
                  width={device.kind === 'busbar' ? device.length * GRID + 6 : 56 * size} height={device.kind === 'busbar' ? 18 : 100 * size + 6}
                  fill="none" stroke="#2563eb" strokeDasharray="4 3" pointerEvents="none" />}
              </g>
              {device.kind === 'busbar' && selectedId === device.id && <rect x={x + device.length * GRID - 5} y={y - 10} width="10" height="20"
                fill="#fff" stroke="#2563eb" style={{ cursor: 'ew-resize' }} aria-label="Изменить длину шины"
                onPointerDown={event => { const start = gridPoint(event.clientX, event.clientY); if (start) startDrag(event, { kind: 'resizeBus', id: device.id, start, length: device.length }) }} />}
              {device.kind !== 'busbar' && mode === 'connect' && devicePortIds(device).map(portId => {
                const point = portPosition(device, portId)!
                return <circle key={portId} cx={point.x * GRID} cy={point.y * GRID} r={7 / camera.zoom} fill="#fff" stroke="#2563eb" strokeWidth={2 / camera.zoom}
                  className="editor-port" aria-label={`${labels[device.kind]}: ${portId === 'top' ? 'верхний' : 'нижний'} вывод`}
                  onPointerDown={event => { const start = gridPoint(event.clientX, event.clientY); if (start) startDrag(event, { kind: 'wire', start, from: { deviceId: device.id, portId }, tap: null }) }} />
              })}
              {editing?.id === device.id ? <foreignObject x={device.kind === 'voltageTransformer' ? labelX - 100 : labelX} y={device.kind === 'voltageTransformer' ? labelY : labelY - 16} width="200" height="80">
                <textarea autoFocus aria-label="Диспетчерское наименование" maxLength={200} value={editing.value}
                  onChange={event => setEditing({ ...editing, value: event.target.value })}
                  onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); patchDevice(device.id, item => ({ ...item, name: editing.value })); setEditing(null) } else if (event.key === 'Escape') setEditing(null) }}
                  onBlur={() => { patchDevice(device.id, item => ({ ...item, name: editing.value })); setEditing(null) }} />
              </foreignObject> : <text x={labelX} y={labelY} textAnchor={device.kind === 'voltageTransformer' ? 'middle' : undefined}
                dominantBaseline={device.kind === 'voltageTransformer' ? 'hanging' : undefined} className="editor-label" onDoubleClick={event => {
                event.stopPropagation()
                if (mode === 'select' && !placement && !spaceRef.current && !panRef.current && performance.now() - lastPanRef.current >= 600) {
                  setEditing({ id: device.id, value: device.name })
                }
              }}>
                <LabelLines value={device.name || 'Двойной щелчок: наименование'} x={labelX} />
              </text>}
              {device.kind === 'transformer' && device.powerKva != null && <text x={labelX} y={labelY + 18 + (labelLines(device.name).length - 1) * LABEL_LINE_HEIGHT} className="editor-label" pointerEvents="none">{formatTransformerPower(device.powerKva)}</text>}
            </g>
          })}
          </g>
          {marquee && (() => {
            const rect = selectionRect(marquee.start, marquee.end)
            const color = marquee.end.x >= marquee.start.x ? '#2563eb' : '#16a34a'
            return <rect x={rect.left * GRID} y={rect.top * GRID} width={(rect.right - rect.left) * GRID} height={(rect.bottom - rect.top) * GRID}
              fill={color} fillOpacity="0.16" stroke={color} strokeWidth={1.5 / camera.zoom} strokeDasharray={`${5 / camera.zoom} ${3 / camera.zoom}`} pointerEvents="none" />
          })()}
          {placement && hover && <g opacity="0.5" pointerEvents="none" aria-label="Предпросмотр размещения">
            <DeviceGlyph device={paletteDevice(placement, hover, 'placement-preview')} />
          </g>}
        </svg>
        {active && propertiesDevice && <DeviceProperties selected={propertiesDevice} camera={camera} size={size}
          setDoc={setDoc} patchDevice={patchDevice} setError={setError}
          onClose={() => setPropertiesId(null)}
          onDelete={() => { setSelectedId(null); setPropertiesId(null); setPending(null) }} />}
      </div>
      <div className="toolbar">
        {doc.connections.length > 0 && <label>Выбранная линия <select value={selectedConnectionId ?? ''} onChange={event => {
          setSelectedConnectionId(event.target.value || null); setSelectedId(null); setSelectedIds([]); setError('')
        }}>
          <option value="">Не выбрана</option>
          {doc.connections.map(connection => <option key={connection.id} value={connection.id}>{connection.id}</option>)}
        </select></label>}
        {selectedConnectionId && doc.connections.some(item => item.id === selectedConnectionId) && <button type="button" className="danger" onClick={() => {
          setDoc(previous => removeConnections(previous, item => item.id === selectedConnectionId))
          setSelectedConnectionId(null)
        }}>Удалить линию</button>}
      </div>
      <EditorMessages status={status} validationError={validationError} discardInvalid={() => draft.getState().discardInvalid()}
        placement={!!placement} mode={mode} pending={pending} previewing={!!previewFrom && !!hoverExact}
        nearbyCount={nearby.length} candidateIssue={candidateIssue} targetAvailable={!!targetPoint}
        incomplete={crossingCheck.incomplete || jumps.incomplete} unresolved={unresolvedCrossings.length > 0}
        selectedCount={selectedIds.length} error={error} />
    </div>
  </div>
}

export default Editor
