import { describe, expect, it, vi } from 'vitest'
import type { KeyboardEvent, PointerEvent } from 'react'
import { createDraftStore, DRAFT_KEY } from './draft'
import { emptyDocument, type Device } from './model'
import { useEditorGestures } from './useEditorGestures'
import type { useGestureState } from './useGestureState'

function fixture() {
  const storage = new Map<string, string>()
  const draft = createDraftStore(() => ({
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => { storage.set(key, value) },
    removeItem: key => { storage.delete(key) },
  }))
  const device: Device = { id: 'a', name: '', kind: 'breaker', voltageKv: 10,
    position: { x: 0, y: 0 }, normalPosition: 'closed' }
  draft.getState().update({ ...emptyDocument(), devices: [device] })
  const gesture = {
    hover: null, hoverExact: null, drag: { kind: 'device', id: 'a', start: { x: 0, y: 0 }, position: { x: 0, y: 0 } },
    marquee: null, setHover: vi.fn(), setHoverExact: vi.fn(), setDrag: vi.fn(), setMarquee: vi.fn(),
    spaceRef: { current: false }, marqueeRef: { current: null }, panRef: { current: null },
    lastPanRef: { current: -Infinity }, captureRef: { current: 1 }, movedRef: { current: false },
  } as unknown as ReturnType<typeof useGestureState>
  const svg = { setPointerCapture: vi.fn(), hasPointerCapture: vi.fn(() => true), releasePointerCapture: vi.fn() }
  const props: Parameters<typeof useEditorGestures>[0] = {
    gesture, doc: draft.getState().doc, draft, camera: { x: 0, y: 0, zoom: 1 }, setCamera: vi.fn(),
    svgRef: { current: svg as unknown as SVGSVGElement }, mode: 'select', setMode: vi.fn(), editing: false,
    placement: null, setPlacement: vi.fn(), setPending: vi.fn(), setPendingTap: vi.fn(),
    setPropertiesId: vi.fn(), setSelectedIds: vi.fn(), setError: vi.fn(),
    screenPoint: (x, y) => ({ x: x * 10, y: y * 10 }), gridPoint: (x, y) => ({ x, y }),
    add: vi.fn(), connect: vi.fn(),
    patchDevice: (id, update, preview) => draft.getState().update(doc => ({ ...doc,
      devices: doc.devices.map(item => item.id === id ? update(item) : item) }), preview),
  }
  return { gesture, draft, storage, props, svg }
}

const pointer = (x: number, y: number, pointerId = 1) => ({ clientX: x, clientY: y, pointerId }) as PointerEvent<SVGSVGElement>

describe('editor gesture coordinator', () => {
  it('commits a drag once and a subsequent capture loss does not undo it', () => {
    const { props, draft, storage } = fixture()
    const before = draft.getState().past.length
    const handlers = useEditorGestures(props)
    handlers.movePointer(pointer(3, 4))
    expect(draft.getState().doc.devices[0].position).toEqual({ x: 3, y: 4 })
    expect(draft.getState().committed.devices[0].position).toEqual({ x: 0, y: 0 })
    handlers.pointerUp(pointer(3, 4))
    expect(draft.getState().past).toHaveLength(before + 1)
    handlers.cancelPointer(pointer(3, 4))
    expect(draft.getState().committed.devices[0].position).toEqual({ x: 3, y: 4 })
    expect(draft.getState().past).toHaveLength(before + 1)
    expect(JSON.parse(storage.get(DRAFT_KEY)!).devices[0].position).toEqual({ x: 3, y: 4 })
    draft.getState().undo()
    expect(draft.getState().doc.devices[0].position).toEqual({ x: 0, y: 0 })
  })

  it('cancels a preview without writing storage or adding history', () => {
    const { props, draft, storage } = fixture()
    const before = storage.get(DRAFT_KEY)
    const history = draft.getState().past.length
    const handlers = useEditorGestures(props)
    handlers.movePointer(pointer(3, 4))
    handlers.cancelPointer(pointer(3, 4))
    expect(draft.getState().doc).toEqual(draft.getState().committed)
    expect(draft.getState().past).toHaveLength(history)
    expect(storage.get(DRAFT_KEY)).toBe(before)
  })

  it('Escape releases capture, cancels preview and resets the interaction', () => {
    const { props, draft, svg } = fixture()
    const handlers = useEditorGestures(props)
    handlers.movePointer(pointer(3, 4))
    const target = {}
    handlers.keyDown({ target, currentTarget: target, code: 'Escape', key: 'Escape' } as KeyboardEvent<SVGSVGElement>)
    expect(svg.releasePointerCapture).toHaveBeenCalledWith(1)
    expect(draft.getState().doc).toEqual(draft.getState().committed)
    expect(props.setPlacement).toHaveBeenCalledWith(null)
    expect(props.setMode).toHaveBeenCalledWith('select')
  })

  it('prioritizes panning over placement and does not create an element', () => {
    const { props, gesture, svg } = fixture()
    gesture.drag = null
    gesture.captureRef.current = null
    props.placement = { kind: 'breaker', voltageKv: 10 }
    gesture.spaceRef.current = true
    const event = { button: 0, pointerId: 7, clientX: 4, clientY: 5,
      preventDefault: vi.fn(), stopPropagation: vi.fn() } as unknown as PointerEvent<SVGSVGElement>
    useEditorGestures(props).pointerDownCapture(event)
    expect(gesture.panRef.current).toEqual({ x: 4, y: 5, camera: props.camera })
    expect(svg.setPointerCapture).toHaveBeenCalledWith(7)
    expect(props.add).not.toHaveBeenCalled()
  })

  it('ignores a second pointer during a drag', () => {
    const { props, draft, gesture } = fixture()
    const handlers = useEditorGestures(props)
    const history = draft.getState().past.length
    handlers.movePointer(pointer(3, 4))
    handlers.movePointer(pointer(9, 9, 2))
    handlers.pointerUp(pointer(9, 9, 2))
    handlers.cancelPointer(pointer(9, 9, 2))
    expect(draft.getState().doc.devices[0].position).toEqual({ x: 3, y: 4 })
    expect(draft.getState().past).toHaveLength(history)
    expect(gesture.captureRef.current).toBe(1)
    handlers.pointerUp(pointer(3, 4))
    expect(draft.getState().past).toHaveLength(history + 1)
  })

  it('does not intercept text editing keys inside the canvas', () => {
    const { props } = fixture()
    const handlers = useEditorGestures(props)
    handlers.keyDown({ target: {}, currentTarget: {}, code: 'Escape', key: 'Escape' } as KeyboardEvent<SVGSVGElement>)
    expect(props.setMode).not.toHaveBeenCalled()
    expect(props.setPlacement).not.toHaveBeenCalled()
  })

  it('rejects moving a segment when it would exceed the waypoint limit', () => {
    const { props, gesture, draft } = fixture()
    const points = [{ x: 0, y: 0 }]
    for (let i = 1; i <= 201; i++) {
      const last = points[i - 1]
      points.push(i % 2 ? { x: last.x + 1, y: last.y } : { x: last.x, y: last.y + 1 })
    }
    gesture.drag = { kind: 'segment', id: 'line', start: { x: 0, y: 0 }, points, index: 0 }
    const handlers = useEditorGestures(props)
    const before = draft.getState().committed
    handlers.movePointer(pointer(0, 5))
    expect(props.setError).toHaveBeenCalledWith(expect.stringContaining('больше 200 точек'))
    handlers.pointerUp(pointer(0, 5))
    expect(draft.getState().doc).toEqual(before)
  })

  it('resizes the left edge from its original geometry throughout a drag', () => {
    const { props, gesture, draft } = fixture()
    const bus: Extract<Device, { kind: 'busbar' }> = { id: 'bus', name: '', kind: 'busbar', voltageKv: 10,
      position: { x: 10, y: 0 }, length: 20, taps: [{ id: 'tap', offset: 4 }] }
    draft.getState().update(doc => ({ ...doc, devices: [...doc.devices, bus] }))
    gesture.drag = { kind: 'resizeBus', id: 'bus', start: { x: 10, y: 0 }, side: 'left', original: bus }
    const handlers = useEditorGestures(props)
    handlers.movePointer(pointer(8, 0))
    handlers.movePointer(pointer(6, 0))
    expect(draft.getState().doc.devices.find(item => item.id === 'bus')).toMatchObject({
      position: { x: 6, y: 0 }, length: 24, taps: [{ id: 'tap', offset: 8 }],
    })
    handlers.pointerUp(pointer(6, 0))
    draft.getState().undo()
    expect(draft.getState().doc.devices.find(item => item.id === 'bus')).toEqual(bus)
    draft.getState().redo()
    expect(draft.getState().doc.devices.find(item => item.id === 'bus')).toMatchObject({ position: { x: 6, y: 0 }, length: 24 })
  })
})
