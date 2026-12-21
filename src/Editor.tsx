import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { DragEvent, PointerEvent } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand'
import SymbolPalette from './fragment/SymbolPalette'
import { isPaletteSelection } from './editor/palette'
import type { PaletteSelection } from './editor/palette'
import { createId } from './utils/id'
import { moveSegment, parseDocument, portPosition, portVoltage, resolvePort, routePoints } from './editor/model'
import type { Connection, Device, Document, Point, PortRef } from './editor/model'
import { fileBlob, MAX_FILE_BYTES } from './editor/draft'
import type { DraftStore } from './editor/draft'
import { DeviceGlyph, GRID, labelPosition } from './editor/DeviceGlyph'
import { applySnap, findSnap } from './editor/snap'
import { can } from './roles'
import { useAppStore } from './store'
import { voltageColor } from './editor/voltage'

const MIME = 'application/x-scheme-device'
const labels: Record<Device['kind'], string> = { busbar: 'Шина', breaker: 'Выключатель', transformer: 'Трансформатор', disconnector: 'Разъединитель', automaticBreaker: 'Автоматический выключатель', carriage: 'Выключатель на тележке', earthingSwitch: 'Заземляющий разъединитель', separator: 'Отделитель' }
type Drag = { kind: 'device'; id: string; start: Point; position: Point; busConnection: boolean } |
  { kind: 'port'; id: string; portId: string; start: Point; position: Point } |
  { kind: 'segment'; id: string; start: Point; points: Point[]; index: number } |
  { kind: 'resizeBus'; id: string; start: Point; length: number }

function Editor({ active, draft }: { active: boolean; draft: StoreApi<DraftStore> }) {
  const { doc, status, dirty, past, future, validationError } = useStore(draft)
  const setDoc = (update: Document | ((previous: Document) => Document)) => draft.getState().update(update)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mode, setMode] = useState<'select' | 'connect'>('select')
  const [pending, setPending] = useState<PortRef | null>(null)
  const [pendingTap, setPendingTap] = useState<{ deviceId: string; id: string; offset: number } | null>(null)
  const [hover, setHover] = useState<Point | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null)
  const [error, setError] = useState('')
  const [zoom, setZoom] = useState(1)
  const svgRef = useRef<SVGSVGElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const movedRef = useRef(false)
  const activeRef = useRef(active)
  const selected = doc.devices.find(item => item.id === selectedId)

  useLayoutEffect(() => { activeRef.current = active }, [active])

  useEffect(() => {
    if (!active) {
      draft.getState().cancelPreview()
      setDrag(null)
      setPending(null)
    }
  }, [active, draft])

  useEffect(() => {
    if ((status !== 'unavailable' && status !== 'invalid' && status !== 'unreadable') || !dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [status, dirty])

  const screenPoint = (clientX: number, clientY: number): Point => {
    const svg = svgRef.current
    const matrix = svg?.getScreenCTM()
    if (!svg || !matrix) return { x: 0, y: 0 }
    const p = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
    return { x: Math.round(p.x / GRID), y: Math.round(p.y / GRID) }
  }
  const add = ({ kind, voltageKv }: PaletteSelection, position: Point) => {
    const base = { id: createId(), name: '', position, voltageKv }
    let device: Device
    if (kind === 'busbar') device = { ...base, kind, length: 20, taps: [] }
    else if (kind === 'transformer') device = { ...base, kind }
    else if (kind.startsWith('carriage')) device = { ...base, kind: 'carriage', normalPosition: kind === 'carriage' ? 'closed' : 'open', carriagePosition: kind === 'carriage-repair' ? 'repair' : kind === 'carriage-test' ? 'test' : 'work' }
    else {
      const deviceKind = kind === 'disconnector' || kind === 'automaticBreaker' || kind === 'earthingSwitch' || kind === 'separator' ? kind : 'breaker'
      device = { ...base, kind: deviceKind, normalPosition: 'closed' }
    }
    setDoc(previous => ({ ...previous, schemaVersion: voltageKv !== 10 || previous.schemaVersion === '1.2'
      ? '1.2' : device.kind === 'earthingSwitch' || device.kind === 'separator' ? '1.1' : previous.schemaVersion,
    devices: [...previous.devices, device] }))
    setSelectedId(device.id)
    setError('')
  }
  const patchDevice = (id: string, update: (device: Device) => Device, preview = false) =>
    draft.getState().update(previous => ({ ...previous, devices: previous.devices.map(device => device.id === id ? update(device) : device) }), preview)

  const startDrag = (event: PointerEvent<SVGElement>, next: Drag) => {
    if ((mode !== 'select' && next.kind === 'segment') || event.button !== 0 || editing) return
    event.stopPropagation()
    movedRef.current = false
    svgRef.current?.setPointerCapture(event.pointerId)
    setDrag(next)
  }
  const movePointer = (event: PointerEvent<SVGSVGElement>) => {
    const point = screenPoint(event.clientX, event.clientY)
    setHover(point)
    if (!drag) return
    if (point.x !== drag.start.x || point.y !== drag.start.y) movedRef.current = true
    if (drag.kind === 'device' || drag.kind === 'port') {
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
      ? { ...device, taps: [...device.taps, { id: tap.id, offset: tap.offset }] }
      : device),
  })
  const connect = (endpoint: PortRef, tap: typeof pendingTap = null) => {
    let nextDoc = doc
    if (pending && pendingTap) nextDoc = attachTap(nextDoc, pendingTap)
    if (tap) nextDoc = attachTap(nextDoc, tap)
    const occupied = nextDoc.connections.some(c => [c.from, c.to].some(p => p.deviceId === endpoint.deviceId && p.portId === endpoint.portId))
    if (occupied) { setError('Этот вывод уже подключён.'); return }
    if (!resolvePort(nextDoc, endpoint)) { setError('Вывод не найден.'); return }
    if (!pending) { setPending(endpoint); setPendingTap(tap); setError(''); return }
    if (pending.deviceId === endpoint.deviceId) { setError('Выберите вывод другого элемента.'); return }
    const voltage = portVoltage(nextDoc, pending)
    if (voltage === null || voltage !== portVoltage(nextDoc, endpoint)) { setError('Напряжения выводов не совпадают.'); return }
    const connection: Connection = { id: createId(), from: pending, to: endpoint, route: { mode: 'auto' } }
    setDoc({ ...nextDoc, connections: [...nextDoc.connections, connection] })
    setPending(null)
    setPendingTap(null)
    setError('')
  }
  const connectBus = (point: Point, device: Extract<Device, { kind: 'busbar' }>) => {
    const offset = Math.max(0, Math.min(device.length, point.x - device.position.x))
    const existing = device.taps.find(item => item.offset === offset)
    const tap = existing ?? { id: createId(), offset }
    connect({ deviceId: device.id, portId: tap.id }, existing ? null : { deviceId: device.id, ...tap })
  }
  const drop = (event: DragEvent<SVGSVGElement>) => {
    event.preventDefault()
    try {
      const selection: unknown = JSON.parse(event.dataTransfer.getData(MIME))
      if (isPaletteSelection(selection)) add(selection, screenPoint(event.clientX, event.clientY))
    } catch {
      setError('Не удалось добавить элемент из палитры.')
    }
  }
  const importFile = async (file: File) => {
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error('Файл слишком большой (максимум 2 МБ).')
      const next = parseDocument(JSON.parse(await file.text()) as unknown)
      if (!activeRef.current || !can(useAppStore.getState().role, 'createElement')) return
      if (draft.getState().dirty && !window.confirm('Заменить текущий черновик открываемой схемой?')) return
      if (!activeRef.current || !can(useAppStore.getState().role, 'createElement')) return
      draft.getState().replace(next); setSelectedId(null); setPending(null); setEditing(null); setError('')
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
  const pendingPoint = pending && resolvePort(pendingTap ? attachTap(doc, pendingTap) : doc, pending)
  const preview = pendingPoint && hover ? routePoints(pendingPoint, hover, { mode: 'auto' }) : []
  const pointsText = (points: Point[]) => points.map(p => `${p.x * GRID},${p.y * GRID}`).join(' ')

  return <div className="editor-layout">
    <SymbolPalette onAdd={selection => add(selection, { x: 20, y: 20 })} />
    <div className="editor-workspace">
      <div className="palette">
        <button type="button" aria-pressed={mode === 'select'} onClick={() => { setMode('select'); setPending(null) }}>Выбор</button>
        <button type="button" aria-pressed={mode === 'connect'} onClick={() => { setMode('connect'); setPending(null) }}>Связать</button>
        <button type="button" disabled={!past.length || !!drag} onClick={() => { draft.getState().undo(); setPending(null); setSelectedId(null) }}>Отменить</button>
        <button type="button" disabled={!future.length || !!drag} onClick={() => { draft.getState().redo(); setPending(null); setSelectedId(null) }}>Повторить</button>
        <button type="button" onClick={save}>Сохранить JSON</button>
        <button type="button" onClick={() => fileRef.current?.click()}>Открыть JSON</button>
        <button type="button" aria-label="Уменьшить масштаб" disabled={zoom <= 0.5} onClick={() => setZoom(value => Math.max(0.5, Math.round((value - 0.25) * 100) / 100))}>−</button>
        <span className="editor-zoom" aria-live="polite">{Math.round(zoom * 100)}%</span>
        <button type="button" aria-label="Увеличить масштаб" disabled={zoom >= 2} onClick={() => setZoom(value => Math.min(2, Math.round((value + 0.25) * 100) / 100))}>+</button>
        <button type="button" onClick={() => setZoom(1)}>100%</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={event => {
          const file = event.target.files?.[0]
          if (file) void importFile(file)
          event.target.value = ''
        }} />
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
      <p className="editor-hint">{mode === 'connect' ? (pending ? 'Выберите второй вывод. Esc отменяет соединение.' : 'Выберите два вывода или подведите выводы друг к другу и отпустите элемент. Отпайку на шине создайте нажатием.') : 'Перетащите элемент или сегмент линии. Двойной щелчок по подписи — редактирование.'}</p>
      <p className="editor-warning">Учебный редактор: УГО требуют проверки специалистом; не использовать для оперативных переключений.</p>
      <p className="editor-hint">Двойной щелчок внутри аппарата меняет нормальное положение: красный — включён, зелёный — отключён. Цвета — экранная индикация, не оформление по ГОСТ.</p>
      {error && <p className="editor-error" role="alert">{error}</p>}
      <div className="canvas-container">
        <svg ref={svgRef} className="editor-canvas" style={{ width: 1100 * zoom, height: 700 * zoom }} viewBox="0 0 1100 700" tabIndex={0} aria-label="Поле редактора схемы"
          onDragOver={event => { if (event.dataTransfer.types.includes(MIME)) event.preventDefault() }} onDrop={drop}
          onPointerMove={movePointer} onPointerUp={() => {
            if ((drag?.kind === 'device' || drag?.kind === 'port') && movedRef.current && mode === 'connect' && !pending) {
              const current = draft.getState().doc
              const snap = findSnap(current, drag.id, drag.kind === 'port' ? drag.portId : undefined)
              if (snap.kind === 'match') {
                draft.getState().update(applySnap(current, snap, createId()))
                setError('')
              } else if (snap.kind === 'blocked') {
                draft.getState().cancelPreview()
                setError(snap.message)
              } else draft.getState().commitPreview()
            } else if (drag && movedRef.current) draft.getState().commitPreview()
            else draft.getState().cancelPreview()
            if (drag?.kind === 'device' && drag.busConnection && !movedRef.current) {
              const device = doc.devices.find(item => item.id === drag.id)
              if (device?.kind === 'busbar') connectBus(drag.start, device)
            }
            if (drag?.kind === 'port' && !movedRef.current) connect({ deviceId: drag.id, portId: drag.portId })
            setDrag(null)
          }} onPointerCancel={() => { draft.getState().cancelPreview(); setDrag(null) }}
          onKeyDown={event => { if (event.key === 'Escape' && !editing) { draft.getState().cancelPreview(); setDrag(null); setPending(null); setMode('select') } }}
          onDoubleClick={event => {
            if (mode !== 'select' || !active || !can(useAppStore.getState().role, 'editElement')) return
            const point = screenPoint(event.clientX, event.clientY)
            const matches = doc.devices.filter(device =>
              device.kind !== 'busbar' && device.kind !== 'transformer' &&
              Math.abs(point.x - device.position.x) <= 2 &&
              point.y >= device.position.y + 3 && point.y <= device.position.y + 7)
            if (matches.length !== 1) return
            const device = matches[0]
            if (device.kind === 'carriage' && device.carriagePosition !== 'work') return
            patchDevice(device.id, d => d.kind !== 'busbar' && d.kind !== 'transformer' ? { ...d, normalPosition: d.normalPosition === 'open' ? 'closed' : 'open' } : d)
          }}
          onPointerDown={event => { if (event.target === event.currentTarget && mode === 'select') setSelectedId(null) }}>
          <defs><pattern id="editor-grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#e8edf3" strokeWidth="0.5" /></pattern></defs>
          <rect width="1100" height="700" fill="url(#editor-grid)" pointerEvents="none" />
          {doc.connections.map(connection => {
            const from = resolvePort(doc, connection.from), to = resolvePort(doc, connection.to)
            if (!from || !to) return null
            const points = routePoints(from, to, connection.route)
            return <g key={connection.id}>
              <polyline points={pointsText(points)} fill="none" stroke={voltageColor(portVoltage(doc, connection.from))} strokeWidth="2" pointerEvents="none" />
              {points.slice(0, -1).map((a, index) => {
                const b = points[index + 1]
                if (a.x === b.x && a.y === b.y) return null
                return <line key={index} x1={a.x * GRID} y1={a.y * GRID} x2={b.x * GRID} y2={b.y * GRID}
                  stroke="transparent" strokeWidth="14" className="editor-segment"
                  onPointerDown={event => startDrag(event, { kind: 'segment', id: connection.id, start: screenPoint(event.clientX, event.clientY), points, index })} />
              })}
            </g>
          })}
          {preview.length > 1 && <polyline points={pointsText(preview)} fill="none" stroke="#64748b" strokeWidth="2" strokeDasharray="5 4" pointerEvents="none" />}
          {doc.devices.map(device => {
            const x = device.position.x * GRID, y = device.position.y * GRID
            const { x: labelX, y: labelY } = labelPosition(device)
            const size = device.kind === 'transformer' ? 2 : 1
            return <g key={device.id}>
              <g className="editor-device" onPointerDown={event => {
                setSelectedId(device.id)
                startDrag(event, { kind: 'device', id: device.id, start: screenPoint(event.clientX, event.clientY), position: device.position, busConnection: device.kind === 'busbar' && mode === 'connect' })
              }}>
                <DeviceGlyph device={device} />
                {device.kind === 'busbar' ? <>
                  <rect x={x} y={y - 12} width={device.length * GRID} height="24" fill="transparent" />
                </> : <>
                  <rect x={x - 25 * size} y={y} width={50 * size} height={100 * size} fill="transparent"
                    role={device.kind === 'transformer' ? undefined : 'button'}
                    aria-label={device.kind === 'transformer' ? undefined : `${labels[device.kind]}: нормальное положение ${device.normalPosition === 'closed' ? 'включён' : 'отключён'}`} />
                </>}
                {selectedId === device.id && <rect x={device.kind === 'busbar' ? x - 3 : x - 28 * size} y={device.kind === 'busbar' ? y - 9 : y - 3}
                  width={device.kind === 'busbar' ? device.length * GRID + 6 : 56 * size} height={device.kind === 'busbar' ? 18 : 100 * size + 6}
                  fill="none" stroke="#2563eb" strokeDasharray="4 3" pointerEvents="none" />}
              </g>
              {device.kind === 'busbar' && selectedId === device.id && <rect x={x + device.length * GRID - 5} y={y - 10} width="10" height="20"
                fill="#fff" stroke="#2563eb" style={{ cursor: 'ew-resize' }} aria-label="Изменить длину шины"
                onPointerDown={event => startDrag(event, { kind: 'resizeBus', id: device.id, start: screenPoint(event.clientX, event.clientY), length: device.length })} />}
              {device.kind !== 'busbar' && mode === 'connect' && (device.kind === 'earthingSwitch' ? ['top'] as const : ['top', 'bottom'] as const).map(portId => {
                const point = portPosition(device, portId)!
                return <circle key={portId} cx={point.x * GRID} cy={point.y * GRID} r="7" fill="#fff" stroke="#2563eb" strokeWidth="2"
                  className="editor-port" aria-label={`${labels[device.kind]}: ${portId === 'top' ? 'верхний' : 'нижний'} вывод`}
                  onPointerDown={event => startDrag(event, { kind: 'port', id: device.id, portId, start: screenPoint(event.clientX, event.clientY), position: device.position })} />
              })}
              {editing?.id === device.id ? <foreignObject x={labelX} y={labelY - 16} width="200" height="32">
                <input autoFocus aria-label="Диспетчерское наименование" maxLength={200} value={editing.value}
                  onChange={event => setEditing({ ...editing, value: event.target.value })}
                  onKeyDown={event => { if (event.key === 'Enter') { patchDevice(device.id, item => ({ ...item, name: editing.value })); setEditing(null) } else if (event.key === 'Escape') setEditing(null) }}
                  onBlur={() => { patchDevice(device.id, item => ({ ...item, name: editing.value })); setEditing(null) }} />
              </foreignObject> : <text x={labelX} y={labelY} className="editor-label" onDoubleClick={event => { event.stopPropagation(); setEditing({ id: device.id, value: device.name }) }}>
                {device.name || 'Двойной щелчок: наименование'}
              </text>}
            </g>
          })}
        </svg>
      </div>
      <div className="toolbar">
        {selected && <><span className="badge">{labels[selected.kind]}</span>
          {selected.kind !== 'busbar' && selected.kind !== 'transformer' && !(selected.kind === 'carriage' && selected.carriagePosition !== 'work') && <button type="button" onClick={() => patchDevice(selected.id, d => d.kind !== 'busbar' && d.kind !== 'transformer' ? { ...d, normalPosition: d.normalPosition === 'open' ? 'closed' : 'open' } : d)}>
            Нормальное положение: {selected.normalPosition === 'open' ? 'отключён' : 'включён'}
          </button>}
          {selected.kind === 'busbar' && <><button type="button" onClick={() => patchDevice(selected.id, d => d.kind === 'busbar' ? { ...d, length: Math.min(200, d.length + 1) } : d)}>Удлинить шину</button>
            <button type="button" disabled={selected.length <= 4 || selected.taps.some(tap => tap.offset >= selected.length)} onClick={() => patchDevice(selected.id, d => d.kind === 'busbar' ? { ...d, length: d.length - 1 } : d)}>Укоротить шину</button></>}
          <button type="button" className="danger" onClick={() => {
            if (!window.confirm('Удалить элемент и подключённые линии?')) return
            setDoc(previous => ({ ...previous, devices: previous.devices.filter(d => d.id !== selected.id), connections: previous.connections.filter(c => c.from.deviceId !== selected.id && c.to.deviceId !== selected.id) }))
            setSelectedId(null); setPending(null)
          }}>Удалить</button>
        </>}
      </div>
    </div>
  </div>
}

export default Editor
