import type { Dispatch, KeyboardEvent, PointerEvent, RefObject, SetStateAction } from 'react'
import type { StoreApi } from 'zustand'
import i18n from '../i18n'
import { panCamera, type Camera } from './camera'
import { wireTarget } from './connectionTarget'
import type { DraftStore } from './draft'
import { GRID } from './glyphGeometry'
import { selectDevices } from './marquee'
import { MAX_ROUTE_POINTS, moveSegment, type Device, type Document, type Point, type PortRef } from './model'
import { moveGroup } from './moveGroup'
import type { PaletteSelection } from './palette'
import { attachTap, type PendingTap } from './prepareConnection'
import type { Drag, useGestureState } from './useGestureState'
import { createId } from '../utils/id'

type Props = {
  gesture: ReturnType<typeof useGestureState>
  doc: Document
  draft: StoreApi<DraftStore>
  camera: Camera
  setCamera: Dispatch<SetStateAction<Camera>>
  svgRef: RefObject<SVGSVGElement | null>
  mode: 'select' | 'connect'
  setMode: (mode: 'select' | 'connect') => void
  editing: boolean
  placement: PaletteSelection | null
  setPlacement: (value: PaletteSelection | null) => void
  setPending: (value: PortRef | null) => void
  setPendingTap: (value: PendingTap) => void
  setPropertiesId: (value: string | null) => void
  setSelectedIds: (value: string[]) => void
  setError: (value: string) => void
  screenPoint: (x: number, y: number) => Point | null
  gridPoint: (x: number, y: number) => Point | null
  add: (selection: PaletteSelection, point: Point) => void
  patchDevice: (id: string, update: (device: Device) => Device, preview?: boolean) => void
  connect: (endpoint: PortRef, tap: PendingTap, pointer: Point, from?: PortRef | null, sourceTap?: PendingTap) => void
}

export function useEditorGestures({ gesture, doc, draft, camera, setCamera, svgRef, mode, setMode,
  editing, placement, setPlacement, setPending, setPendingTap, setPropertiesId, setSelectedIds,
  setError, screenPoint, gridPoint, add, patchDevice, connect }: Props) {
  const { hover, setHover, setHoverExact, drag, setDrag, setMarquee, spaceRef, marqueeRef,
    panRef, lastPanRef, captureRef, movedRef } = gesture

  const startDrag = (event: PointerEvent<SVGElement>, next: Drag) => {
    if (captureRef.current !== null || (mode !== 'select' && next.kind === 'segment') || event.button !== 0 || editing) return
    event.stopPropagation()
    movedRef.current = false
    if (next.kind === 'wire') {
      const exact = screenPoint(event.clientX, event.clientY)
      if (!exact) return
      const sourceDoc = next.tap ? attachTap(doc, next.tap) : doc
      const source = wireTarget(sourceDoc, { x: exact.x / GRID, y: exact.y / GRID }, Math.min(1, 7 / (camera.zoom * GRID)))
      if (source.kind !== 'port' || source.ref.deviceId !== next.from.deviceId || source.ref.portId !== next.from.portId) {
        setError(source.kind === 'error' ? source.message : i18n.t('errors:gestures.missingSourcePort'))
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
    if (captureRef.current !== null && event.pointerId !== captureRef.current) return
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
        ...device, length: Math.max(4, ...device.taps.map(tap => tap.offset), Math.min(200, drag.length + point.x - drag.start.x)),
      } : device, true)
    } else {
      const a = drag.points[drag.index], b = drag.points[drag.index + 1]
      const coordinate = a.x === b.x ? a.x + point.x - drag.start.x : a.y + point.y - drag.start.y
      const via = moveSegment(drag.points, drag.index, coordinate)
      if (via.length > MAX_ROUTE_POINTS) {
        draft.getState().cancelPreview()
        movedRef.current = false
        setError(i18n.t('errors:gestures.routeTooComplex'))
        return
      }
      setError('')
      draft.getState().update(previous => ({ ...previous, connections: previous.connections.map(connection =>
        connection.id === drag.id ? { ...connection, route: { mode: 'manual', via } } : connection) }), true)
    }
  }
  const pointerDownCapture = (event: PointerEvent<SVGSVGElement>) => {
    if (captureRef.current !== null) { event.stopPropagation(); return }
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
  }
  const pointerUp = (event: PointerEvent<SVGSVGElement>) => {
    if (captureRef.current === null || event.pointerId !== captureRef.current) return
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
  }
  const cancelGesture = () => {
    const pointerId = captureRef.current
    captureRef.current = null; panRef.current = null; marqueeRef.current = null
    if (pointerId !== null && svgRef.current?.hasPointerCapture(pointerId)) svgRef.current.releasePointerCapture(pointerId)
    setMarquee(null); draft.getState().cancelPreview(); setDrag(null)
  }
  const cancelPointer = (event: PointerEvent<SVGSVGElement>) => {
    if (captureRef.current === null || event.pointerId !== captureRef.current) return
    cancelGesture()
  }
  const keyDown = (event: KeyboardEvent<SVGSVGElement>) => {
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
      cancelGesture()
      setPending(null); setPendingTap(null); setPlacement(null); setMode('select'); setPropertiesId(null)
    }
  }
  return { startDrag, movePointer, pointerDownCapture, pointerUp, cancelPointer, cancelGesture, keyDown }
}
