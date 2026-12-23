import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { fitCamera, initialCamera, zoomCamera, type Camera, type Size } from './camera'
import { GRID } from './glyphGeometry'
import type { Point } from './model'

export function useEditorCamera(active: boolean, wheelBlocked: boolean, panRef: RefObject<unknown>, marqueeRef: RefObject<unknown>, empty: boolean, setError: (message: string) => void) {
  const [camera, setCamera] = useState<Camera>(initialCamera)
  const [size, setSize] = useState<Size>({ width: 1100, height: 700 })
  const svgRef = useRef<SVGSVGElement>(null)
  const contentRef = useRef<SVGGElement>(null)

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
      if ((!event.ctrlKey && !event.metaKey) || wheelBlocked || panRef.current || marqueeRef.current) return
      const point = screenPoint(event.clientX, event.clientY)
      if (!point) return
      event.preventDefault()
      setCamera(current => zoomCamera(current, point, current.zoom * Math.exp(-event.deltaY * 0.002)))
    }
    svg.addEventListener('wheel', wheel, { passive: false })
    return () => svg.removeEventListener('wheel', wheel)
  }, [active, wheelBlocked, panRef, marqueeRef])

  const zoomCenter = (next: number) => setCamera(current => zoomCamera(current,
    { x: current.x + size.width / (2 * current.zoom), y: current.y + size.height / (2 * current.zoom) }, next))
  const fit = () => {
    if (empty) { setCamera(initialCamera); return }
    try {
      const bbox = contentRef.current?.getBBox()
      if (bbox) setCamera(fitCamera({ x: bbox.x, y: bbox.y, width: bbox.width, height: bbox.height }, size))
    } catch { setError('Не удалось определить границы схемы.') }
  }
  return { camera, setCamera, size, svgRef, contentRef, screenPoint, gridPoint, zoomCenter, fit }
}
