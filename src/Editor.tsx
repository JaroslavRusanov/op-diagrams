import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent, PointerEvent } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand'
import SymbolPalette from './fragment/SymbolPalette'
import { isPaletteSelection } from './editor/palette'
import type { PaletteSelection } from './editor/palette'
import { createId } from './utils/id'
import { moveSegment, parseDocument, portPosition, portVoltage, removeConnections, resolvePort, routePoints } from './editor/model'
import type { Connection, Device, Document, Point, PortRef } from './editor/model'
import { fileBlob, MAX_FILE_BYTES } from './editor/draft'
import type { DraftStore } from './editor/draft'
import { DeviceGlyph } from './editor/DeviceGlyph'
import { GRID, labelPosition } from './editor/glyphGeometry'
import { can } from './roles'
import { useAppStore } from './store'
import { voltageColor } from './editor/voltage'
import { clampZoom, fitCamera, initialCamera, panCamera, zoomCamera } from './editor/camera'
import type { Camera, Size } from './editor/camera'
import { hitSegments } from './editor/hitTest'
import { connectionIssue, nearbyPorts, wireTarget, withPreviewTaps } from './editor/connectionTarget'
import { applyDeviceProperties } from './editor/properties'
import { formatTransformerPower } from './editor/power'
import { findCrossings } from './editor/crossings'
import { selectDevices, selectionRect } from './editor/marquee'
import { moveGroup } from './editor/moveGroup'
import { lineJumps } from './editor/lineJumps'

const MIME = 'application/x-scheme-device'
const labels: Record<Device['kind'], string> = { busbar: 'Шина', breaker: 'Выключатель', transformer: 'Трансформатор', disconnector: 'Разъединитель', automaticBreaker: 'Автоматический выключатель', carriage: 'Выключатель на тележке', earthingSwitch: 'Заземляющий разъединитель', separator: 'Отделитель' }
type Drag = { kind: 'device'; id: string; start: Point; position: Point } |
  { kind: 'group'; start: Point; ids: string[]; original: Document; revision: number } |
  { kind: 'wire'; start: Point; from: PortRef; tap: PendingTap } |
  { kind: 'segment'; id: string; start: Point; points: Point[]; index: number } |
  { kind: 'resizeBus'; id: string; start: Point; length: number }
type PendingTap = { deviceId: string; id: string; offset: number } | null

function paletteDevice({ kind, voltageKv }: PaletteSelection, position: Point, id: string): Device {
  const base = { id, name: '', position, voltageKv }
  if (kind === 'busbar') return { ...base, kind, length: 20, taps: [] }
  if (kind === 'transformer') return { ...base, kind, powerKva: null }
  if (kind.startsWith('carriage')) return { ...base, kind: 'carriage', normalPosition: kind === 'carriage' ? 'closed' : 'open', carriagePosition: kind === 'carriage-repair' ? 'repair' : kind === 'carriage-test' ? 'test' : 'work' }
  const deviceKind = kind === 'disconnector' || kind === 'automaticBreaker' || kind === 'earthingSwitch' || kind === 'separator' ? kind : 'breaker'
  return { ...base, kind: deviceKind, normalPosition: 'closed' }
}

function Editor({ active, draft }: { active: boolean; draft: StoreApi<DraftStore> }) {
  const { doc, status, dirty, past, future, validationError } = useStore(draft)
  const setDoc = (update: Document | ((previous: Document) => Document)) => draft.getState().update(update)
  const [selectedId, setSelectedId] = useState<string | null>(null)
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
  const [camera, setCamera] = useState<Camera>(initialCamera)
  const [size, setSize] = useState<Size>({ width: 1100, height: 700 })
  const spaceRef = useRef(false)
  const marqueeRef = useRef<{ start: Point; end: Point; clientX: number; clientY: number; moved: boolean } | null>(null)
  const panRef = useRef<{ x: number; y: number; camera: Camera } | null>(null)
  const lastPanRef = useRef(-Infinity)
  const captureRef = useRef<number | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const contentRef = useRef<SVGGElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const movedRef = useRef(false)
  const activeRef = useRef(active)
  const selected = doc.devices.find(item => item.id === selectedId)
  const crossingCheck = useMemo(() => findCrossings(doc), [doc])
  const jumps = useMemo(() => lineJumps(doc), [doc])
  const unresolvedCrossings = crossingCheck.crossings.filter(crossing => !jumps.crossings.some(point =>
    crossing.from.x === crossing.to.x && crossing.from.y === crossing.to.y &&
    point.x === crossing.from.x && point.y === crossing.from.y))

  useLayoutEffect(() => { activeRef.current = active }, [active])

  useLayoutEffect(() => {
    const svg = svgRef.current
    if (!svg || !active) return
    const updateSize = () => {
      const rect = svg.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) setSize({ width: rect.width, height: rect.height })
    }
    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(svg)
    return () => observer.disconnect()
  }, [active])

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
      }
    }
  }, [active, draft])

  useEffect(() => {
    if ((status !== 'unavailable' && status !== 'invalid' && status !== 'unreadable') || !dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [status, dirty])

  const screenPoint = (clientX: number, clientY: number): Point | null => {
    const svg = svgRef.current
    const matrix = svg?.getScreenCTM()
    if (!svg || !matrix) return null
    try {
      const p = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
      return Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null
    } catch { return null }
  }
  const gridPoint = (clientX: number, clientY: number): Point | null => {
    const p = screenPoint(clientX, clientY)
    return p ? { x: Math.round(p.x / GRID), y: Math.round(p.y / GRID) } : null
  }
  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !active) return
    const wheel = (event: WheelEvent) => {
      if ((!event.ctrlKey && !event.metaKey) || editing || drag || panRef.current || marqueeRef.current) return
      const point = screenPoint(event.clientX, event.clientY)
      if (!point) return
      event.preventDefault()
      setCamera(current => zoomCamera(current, point, current.zoom * Math.exp(-event.deltaY * 0.002)))
    }
    svg.addEventListener('wheel', wheel, { passive: false })
    return () => svg.removeEventListener('wheel', wheel)
  }, [active, drag, editing])
  const zoomCenter = (next: number) => setCamera(current => zoomCamera(current,
    { x: current.x + size.width / (2 * current.zoom), y: current.y + size.height / (2 * current.zoom) }, next))
  const fit = () => {
    if (!doc.devices.length && !doc.connections.length) { setCamera(initialCamera); return }
    try {
      const bbox = contentRef.current?.getBBox()
      if (bbox) setCamera(fitCamera({ x: bbox.x, y: bbox.y, width: bbox.width, height: bbox.height }, size))
    } catch { setError('Не удалось определить границы схемы.') }
  }
  const add = ({ kind, voltageKv }: PaletteSelection, position: Point) => {
    const device = paletteDevice({ kind, voltageKv }, position, createId())
    setDoc(previous => ({ ...previous, schemaVersion: device.kind === 'transformer' || previous.schemaVersion === '1.4' ? '1.4' : previous.schemaVersion === '1.3' ? '1.3' : voltageKv !== 10 || previous.schemaVersion === '1.2'
      ? '1.2' : device.kind === 'earthingSwitch' || device.kind === 'separator' ? '1.1' : previous.schemaVersion,
    devices: [...previous.devices, device] }))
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
  const attachTap = (current: Document, tap: NonNullable<typeof pendingTap>): Document => ({
    ...current,
    devices: current.devices.map(device => device.id === tap.deviceId && device.kind === 'busbar'
      ? { ...device, taps: [...device.taps, { id: tap.id, offset: tap.offset, automatic: true }] }
      : device),
  })
  const connect = (endpoint: PortRef, tap: PendingTap, pointer: Point, from = pending, sourceTap = pendingTap) => {
    let nextDoc = doc
    if (from && sourceTap) nextDoc = attachTap(nextDoc, sourceTap)
    if (tap) nextDoc = attachTap(nextDoc, tap)
    const radius = Math.min(1, 7 / (camera.zoom * GRID))
    const atPointer = nearbyPorts(withPreviewTaps(nextDoc, pointer, radius), pointer, radius)
    if (atPointer.length > 1) {
      setError('Рядом несколько выводов: разнесите их и выберите нужный.'); return
    }
    if (atPointer.length !== 1 || atPointer[0].deviceId !== endpoint.deviceId || atPointer[0].portId !== endpoint.portId) {
      setError('Вывод не найден под указателем.'); return
    }
    const occupied = nextDoc.connections.some(c => [c.from, c.to].some(p => p.deviceId === endpoint.deviceId && p.portId === endpoint.portId))
    if (occupied) { setError('Этот вывод уже подключён.'); return }
    if (!resolvePort(nextDoc, endpoint)) { setError('Вывод не найден.'); return }
    if (!from) { setPending(endpoint); setPendingTap(tap); setError(''); return }
    if (nextDoc.connections.some(c => [c.from, c.to].some(p => p.deviceId === from.deviceId && p.portId === from.portId))) {
      setError('Исходный вывод уже подключён.'); return
    }
    if (from.deviceId === endpoint.deviceId) { setError('Выберите вывод другого элемента.'); return }
    const issue = connectionIssue(nextDoc, from, endpoint)
    if (issue) { setError(issue); return }
    const connection: Connection = { id: createId(), from, to: endpoint, route: { mode: 'auto' } }
    setDoc({ ...nextDoc, schemaVersion: (sourceTap || tap) && nextDoc.schemaVersion !== '1.4' ? '1.3' : nextDoc.schemaVersion, connections: [...nextDoc.connections, connection] })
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
      const selection: unknown = JSON.parse(event.dataTransfer.getData(MIME))
      const point = gridPoint(event.clientX, event.clientY)
      if (isPaletteSelection(selection) && point) { add(selection, point); setPlacement(null) }
    } catch {
      setError('Не удалось добавить элемент из палитры.')
    }
  }
  const importFile = async (file: File) => {
    const revision = draft.getState().revision
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error('Файл слишком большой (максимум 2 МБ).')
      const next = parseDocument(JSON.parse(await file.text()) as unknown)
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
  const save = () => {
    try {
      const url = URL.createObjectURL(fileBlob(doc))
      const link = window.document.createElement('a')
      link.href = url; link.download = 'scheme.json'; link.click()
      URL.revokeObjectURL(url)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить JSON.')
    }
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
      <div className="palette">
        <button type="button" aria-pressed={mode === 'select' && !placement} onClick={() => { setMode('select'); setPending(null); setPendingTap(null); setPlacement(null) }}>Выбор</button>
        <button type="button" aria-pressed={mode === 'connect'} onClick={() => {
          setMode('connect'); setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null)
          setPending(null); setPendingTap(null); setPlacement(null)
        }}>Связать</button>
        <button type="button" disabled={!past.length || !!drag} onClick={() => { draft.getState().undo(); setPending(null); setPendingTap(null); setPlacement(null); setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null) }}>Отменить</button>
        <button type="button" disabled={!future.length || !!drag} onClick={() => { draft.getState().redo(); setPending(null); setPendingTap(null); setPlacement(null); setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null) }}>Повторить</button>
        <button type="button" onClick={save}>Сохранить JSON</button>
        <button type="button" onClick={() => fileRef.current?.click()}>Открыть JSON</button>
        <button type="button" disabled={status === 'invalid' || status === 'unreadable'} onClick={() => {
          if (!window.confirm('Сбросить черновик и историю правок? Это действие нельзя отменить.')) return
          if (!draft.getState().reset()) return
          const pointerId = captureRef.current
          captureRef.current = null
          panRef.current = null
          if (pointerId !== null && svgRef.current?.hasPointerCapture(pointerId)) svgRef.current.releasePointerCapture(pointerId)
          marqueeRef.current = null; setMarquee(null)
          setDrag(null); setPending(null); setPendingTap(null); setPlacement(null); setEditing(null)
          setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null); setMode('select'); setError('')
        }}>Сбросить черновик</button>
        <button type="button" aria-label="Уменьшить масштаб" onClick={() => zoomCenter(clampZoom(camera.zoom / 1.25))}>−</button>
        <span className="editor-zoom" aria-live="polite">{Math.round(camera.zoom * 100)}%</span>
        <button type="button" aria-label="Увеличить масштаб" onClick={() => zoomCenter(clampZoom(camera.zoom * 1.25))}>+</button>
        <button type="button" onClick={() => zoomCenter(1)}>100%</button>
        <button type="button" onClick={fit}>Вся схема</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={event => {
          const file = event.target.files?.[0]
          if (file) void importFile(file)
          event.target.value = ''
        }} />
      </div>
      <div className="canvas-container">
        <svg ref={svgRef} className="editor-canvas" viewBox={`${camera.x} ${camera.y} ${size.width / camera.zoom} ${size.height / camera.zoom}`} tabIndex={0} aria-label="Поле редактора схемы"
          onDragOver={event => { if (event.dataTransfer.types.includes(MIME)) event.preventDefault() }} onDrop={drop}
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
              draft.getState().cancelPreview(); setDrag(null); setPending(null); setPendingTap(null); setPlacement(null); setMode('select')
            }
          }}
          onDoubleClick={event => {
            if (placement || spaceRef.current || panRef.current ||
                performance.now() - lastPanRef.current < 600 || !active || !can(useAppStore.getState().role, 'editElement')) return
            const hit = window.document.elementFromPoint(event.clientX, event.clientY)
            if (hit === event.currentTarget) { fit(); return }
            if (mode !== 'select') return
            if (!hit?.closest('.editor-device')) return
            const point = gridPoint(event.clientX, event.clientY)
            if (!point) return
            const matches = doc.devices.filter(device =>
              device.kind !== 'busbar' && device.kind !== 'transformer' &&
              Math.abs(point.x - device.position.x) <= 2 &&
              point.y >= device.position.y + 3 && point.y <= device.position.y + 7)
            if (matches.length !== 1) return
            const device = matches[0]
            if (device.kind === 'carriage' && device.carriagePosition !== 'work') return
            patchDevice(device.id, d => d.kind !== 'busbar' && d.kind !== 'transformer' ? { ...d, normalPosition: d.normalPosition === 'open' ? 'closed' : 'open' } : d)
          }}
          onPointerDown={event => { if (event.button === 0 && event.target === event.currentTarget && mode === 'select') { setSelectedId(null); setSelectedIds([]); setSelectedConnectionId(null) } }}>
          <defs><pattern id="editor-grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#e8edf3" strokeWidth="0.5" /></pattern></defs>
          <rect x={camera.x} y={camera.y} width={size.width / camera.zoom} height={size.height / camera.zoom} fill="url(#editor-grid)" pointerEvents="none" />
          <g ref={contentRef}>
          {doc.connections.map(connection => {
            const from = resolvePort(doc, connection.from), to = resolvePort(doc, connection.to)
            if (!from || !to) return null
            const points = routePoints(from, to, connection.route)
            return <g key={connection.id}>
              {jumps.paths.has(connection.id)
                ? <path d={jumps.paths.get(connection.id)} fill="none" stroke={selectedConnectionId === connection.id ? '#2563eb' : voltageColor(portVoltage(doc, connection.from))} strokeWidth={selectedConnectionId === connection.id ? 4 : 2} pointerEvents="none" />
                : <polyline points={pointsText(points)} fill="none" stroke={selectedConnectionId === connection.id ? '#2563eb' : voltageColor(portVoltage(doc, connection.from))} strokeWidth={selectedConnectionId === connection.id ? 4 : 2} pointerEvents="none" />}
              {points.slice(0, -1).map((a, index) => {
                const b = points[index + 1]
                if (a.x === b.x && a.y === b.y) return null
                return <line key={index} x1={a.x * GRID} y1={a.y * GRID} x2={b.x * GRID} y2={b.y * GRID}
                  stroke="transparent" strokeWidth={14 / camera.zoom} className="editor-segment"
                  onPointerDown={event => {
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
                  }} />
              })}
            </g>
          })}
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
              <g className="editor-device" onPointerDown={event => {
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
                    role={device.kind === 'transformer' ? undefined : 'button'}
                    aria-label={device.kind === 'transformer' ? undefined : `${labels[device.kind]}: нормальное положение ${device.normalPosition === 'closed' ? 'включён' : 'отключён'}`} />
                </>}
                {(selectedId === device.id || selectedIds.includes(device.id)) && <rect x={device.kind === 'busbar' ? x - 3 : x - 28 * size} y={device.kind === 'busbar' ? y - 9 : y - 3}
                  width={device.kind === 'busbar' ? device.length * GRID + 6 : 56 * size} height={device.kind === 'busbar' ? 18 : 100 * size + 6}
                  fill="none" stroke="#2563eb" strokeDasharray="4 3" pointerEvents="none" />}
              </g>
              {device.kind === 'busbar' && selectedId === device.id && <rect x={x + device.length * GRID - 5} y={y - 10} width="10" height="20"
                fill="#fff" stroke="#2563eb" style={{ cursor: 'ew-resize' }} aria-label="Изменить длину шины"
                onPointerDown={event => { const start = gridPoint(event.clientX, event.clientY); if (start) startDrag(event, { kind: 'resizeBus', id: device.id, start, length: device.length }) }} />}
              {device.kind !== 'busbar' && mode === 'connect' && (device.kind === 'earthingSwitch' ? ['top'] as const : ['top', 'bottom'] as const).map(portId => {
                const point = portPosition(device, portId)!
                return <circle key={portId} cx={point.x * GRID} cy={point.y * GRID} r={7 / camera.zoom} fill="#fff" stroke="#2563eb" strokeWidth={2 / camera.zoom}
                  className="editor-port" aria-label={`${labels[device.kind]}: ${portId === 'top' ? 'верхний' : 'нижний'} вывод`}
                  onPointerDown={event => { const start = gridPoint(event.clientX, event.clientY); if (start) startDrag(event, { kind: 'wire', start, from: { deviceId: device.id, portId }, tap: null }) }} />
              })}
              {editing?.id === device.id ? <foreignObject x={labelX} y={labelY - 16} width="200" height="32">
                <input autoFocus aria-label="Диспетчерское наименование" maxLength={200} value={editing.value}
                  onChange={event => setEditing({ ...editing, value: event.target.value })}
                  onKeyDown={event => { if (event.key === 'Enter') { patchDevice(device.id, item => ({ ...item, name: editing.value })); setEditing(null) } else if (event.key === 'Escape') setEditing(null) }}
                  onBlur={() => { patchDevice(device.id, item => ({ ...item, name: editing.value })); setEditing(null) }} />
              </foreignObject> : <text x={labelX} y={labelY} className="editor-label" onDoubleClick={event => {
                event.stopPropagation()
                if (mode === 'select' && !placement && !spaceRef.current && !panRef.current && performance.now() - lastPanRef.current >= 600) {
                  setEditing({ id: device.id, value: device.name })
                }
              }}>
                {device.name || 'Двойной щелчок: наименование'}
              </text>}
              {device.kind === 'transformer' && device.powerKva != null && <text x={labelX} y={labelY + 18} className="editor-label" pointerEvents="none">{formatTransformerPower(device.powerKva)}</text>}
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
        {selected && <div className="toolbar editor-floating-toolbar" style={{
          left: Math.max(0, Math.min(size.width - 270, (selected.position.x * GRID - camera.x +
            (selected.kind === 'busbar' ? selected.length * GRID : selected.kind === 'transformer' ? 50 : 25)) * camera.zoom + 12)),
          top: Math.max(0, Math.min(size.height - 260, (selected.position.y * GRID - camera.y) * camera.zoom - 12)),
        }}><form className="editor-properties" aria-label="Свойства элемента"
          key={JSON.stringify([selected.id, selected.name, selected.kind === 'transformer' ? selected.powerKva : null, selected.kind !== 'busbar' && selected.kind !== 'transformer' ? selected.normalPosition : null])}
          onSubmit={event => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            try {
              const next = applyDeviceProperties(selected, {
                name: String(data.get('name') ?? ''),
                normalPosition: String(data.get('normalPosition') ?? ''),
                powerKva: String(data.get('powerKva') ?? ''),
              })
              setDoc(previous => ({ ...previous, schemaVersion: next.kind === 'transformer' ? '1.4' : previous.schemaVersion,
                devices: previous.devices.map(device => device.id === selected.id ? next : device) }))
              setError('')
            } catch (reason) {
              setError(reason instanceof Error ? reason.message : 'Не удалось изменить свойства.')
            }
          }}>
            <span className="badge">{labels[selected.kind]}</span>
            <label>Диспетчерское наименование <input name="name" maxLength={200} defaultValue={selected.name} /></label>
            {selected.kind === 'transformer' && <label>Номинальная мощность, кВА <input name="powerKva" type="number" min="0" step="any" defaultValue={selected.powerKva ?? ''} /></label>}
            {selected.kind !== 'busbar' && selected.kind !== 'transformer' && <label>Нормальное положение <select name="normalPosition" defaultValue={selected.normalPosition}>
              <option value="open">Отключён</option>
              <option value="closed" disabled={selected.kind === 'carriage' && selected.carriagePosition !== 'work'}>Включён</option>
            </select></label>}
            <button type="submit">Применить свойства</button>
          </form>
          {selected.kind === 'busbar' && <><button type="button" onClick={() => patchDevice(selected.id, d => d.kind === 'busbar' ? { ...d, length: Math.min(200, d.length + 1) } : d)}>Удлинить шину</button>
            <button type="button" disabled={selected.length <= 4 || selected.taps.some(tap => tap.offset >= selected.length)} onClick={() => patchDevice(selected.id, d => d.kind === 'busbar' ? { ...d, length: d.length - 1 } : d)}>Укоротить шину</button></>}
          <button type="button" className="danger" onClick={() => {
            if (!window.confirm('Удалить элемент и подключённые линии?')) return
            setDoc(previous => {
              const next = removeConnections(previous, c => c.from.deviceId === selected.id || c.to.deviceId === selected.id)
              return { ...next, devices: next.devices.filter(d => d.id !== selected.id) }
            })
            setSelectedId(null); setPending(null)
          }}>Удалить</button>
        </div>}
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
      <p className={status === 'saved' || status === 'empty' ? 'editor-hint' : 'editor-error'} role="status">
        {status === 'saved' ? 'Черновик сохранён в этой вкладке. Для хранения после её закрытия выгрузите JSON.' :
          status === 'empty' ? 'Изменения будут сохраняться в этой вкладке.' :
          status === 'invalid' ? 'Сохранённый черновик повреждён или имеет неизвестный формат. Он не перезаписывается; текущие правки доступны только в памяти.' :
          status === 'unreadable' ? 'Не удалось прочитать черновик. Он не перезаписывается; текущие правки доступны только в памяти.' :
          'Не удалось сохранить черновик: после перезагрузки последние правки могут потеряться. Выгрузите JSON.'}
      </p>
      {(status === 'invalid' || status === 'unreadable') && <button type="button" onClick={() => {
        if (window.confirm('Заменить существующий черновик текущей схемой? Это действие нельзя отменить.')) draft.getState().discardInvalid()
      }}>Заменить недоступный черновик</button>}
      {validationError && <p className="editor-error" role="alert">{validationError}</p>}
      <p className="editor-hint">{placement ? 'Выберите положение на поле или переместите стрелками; Enter подтверждает, Esc отменяет.' : mode === 'connect' ? (pending ? 'Выберите второй вывод. Esc отменяет соединение.' : 'Выберите два вывода или перетащите линию от вывода к другому выводу или шине.') : 'Выберите линию, затем перетащите её сегмент. Двойной щелчок по подписи — редактирование.'}</p>
      {mode === 'connect' && <p className="editor-hint" role="status" style={{ minHeight: '1.4em' }}>
        {previewFrom && hoverExact ? nearby.length > 1 ? 'Рядом несколько выводов: разнесите их.' :
          candidateIssue || (targetPoint ? 'Допустимый вывод: нажмите или отпустите для соединения.' : '') : ''}
      </p>}
      <p className="editor-warning">Учебный редактор: УГО требуют проверки специалистом; не использовать для оперативных переключений.</p>
      {crossingCheck.incomplete || jumps.incomplete ? <p className="editor-warning">Проверка пересечений линий неполная: превышен лимит сегментов или результатов. Проверьте схему вручную.</p> :
        unresolvedCrossings.length > 0 && <p className="editor-warning">Обнаружены неоднозначные пересечения или наложения линий. Они не создают электрическую связь; проверьте выделенные места вручную.</p>}
      <p className="editor-hint">Рамка слева направо выделяет элементы целиком, справа налево — пересечённые. Средняя кнопка или пробел с перетаскиванием — панорама; двойной щелчок по пустому месту — вся схема; Ctrl/⌘ + колесо — масштаб.</p>
      {selectedIds.length > 0 && <p className="editor-hint" role="status">Выбрано элементов: {selectedIds.length}. Перетащите любой выбранный элемент для перемещения группы.</p>}
      <p className="editor-hint">Двойной щелчок внутри аппарата меняет нормальное положение: красный — включён, зелёный — отключён. Цвета — экранная индикация, не оформление по ГОСТ.</p>
      {error && <p className="editor-error" role="alert">{error}</p>}
    </div>
  </div>
}

export default Editor
