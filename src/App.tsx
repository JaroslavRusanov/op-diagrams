import { useEffect, useMemo, useRef, useState } from 'react'
import { scene } from './scheme3440/data'
import { SchemeView } from './scheme3440/SchemeView'
import './App.css'

interface ViewBox {
  x: number
  y: number
  w: number
  h: number
}

const SCENE_W = scene.width
const SCENE_H = scene.height
const SCENE_RATIO = SCENE_W / SCENE_H
const MIN_W = 320

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function fitTo(size: { w: number; h: number }): ViewBox {
  if (size.w === 0 || size.h === 0) {
    return { x: 0, y: 0, w: SCENE_W, h: SCENE_H }
  }
  const ratio = size.w / size.h
  if (ratio >= SCENE_RATIO) {
    const h = SCENE_H
    const w = h * ratio
    return { x: (SCENE_W - w) / 2, y: 0, w, h }
  }
  const w = SCENE_W
  const h = w / ratio
  return { x: 0, y: (SCENE_H - h) / 2, w, h }
}

function zoomAt(
  view: ViewBox,
  px: number,
  py: number,
  width: number,
  height: number,
  factor: number,
): ViewBox {
  const nextW = clamp(view.w / factor, MIN_W, SCENE_W * 1.8)
  const nextH = nextW * (view.h / view.w)
  const worldX = view.x + (px / width) * view.w
  const worldY = view.y + (py / height) * view.h
  return {
    x: worldX - (px / width) * nextW,
    y: worldY - (py / height) * nextH,
    w: nextW,
    h: nextH,
  }
}

function App() {
  const hostRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const dragRef = useRef<{ x: number; y: number; view: ViewBox } | null>(null)
  const fittedRef = useRef(false)

  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setView] = useState<ViewBox>({ x: 0, y: 0, w: SCENE_W, h: SCENE_H })
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (!rect) return
      const next = { w: rect.width, h: rect.height }
      setSize(next)
      if (!fittedRef.current) {
        fittedRef.current = true
        setView(fitTo(next))
      }
    })
    observer.observe(host)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const rect = svg.getBoundingClientRect()
      const factor = event.deltaY < 0 ? 1.16 : 1 / 1.16
      setView((current) =>
        zoomAt(
          current,
          event.clientX - rect.left,
          event.clientY - rect.top,
          rect.width,
          rect.height,
          factor,
        ),
      )
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [])

  const zoomButton = (factor: number) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return
    setView((current) =>
      zoomAt(current, rect.width / 2, rect.height / 2, rect.width, rect.height, factor),
    )
  }

  const fit = () => setView(fitTo(size))

  const zoomLabel = useMemo(() => {
    const percent = (fitTo(size).w / view.w) * 100
    return `${Math.round(percent)}%`
  }, [size, view.w])

  return (
    <div className="viewer" ref={hostRef}>
      <svg
        ref={svgRef}
        className={dragging ? 'scheme dragging' : 'scheme'}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          dragRef.current = { x: event.clientX, y: event.clientY, view }
          setDragging(true)
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current
          if (!drag) return
          const rect = event.currentTarget.getBoundingClientRect()
          const dx = ((event.clientX - drag.x) * drag.view.w) / rect.width
          const dy = ((event.clientY - drag.y) * drag.view.h) / rect.height
          setView({ ...drag.view, x: drag.view.x - dx, y: drag.view.y - dy })
        }}
        onPointerUp={(event) => {
          dragRef.current = null
          setDragging(false)
          event.currentTarget.releasePointerCapture(event.pointerId)
        }}
        onPointerCancel={() => {
          dragRef.current = null
          setDragging(false)
        }}
        onDoubleClick={() => setView(fitTo(size))}
      >
        <rect x={-2000} y={-2000} width={SCENE_W + 4000} height={SCENE_H + 4000} fill="#f2f1ed" />
        <rect x={0} y={0} width={SCENE_W} height={SCENE_H} fill="#fff" />
        <SchemeView scene={scene} />
      </svg>

      <div className="zoom-controls" aria-label="Масштаб">
        <button type="button" onClick={() => zoomButton(1.35)} title="Приблизить">
          +
        </button>
        <button type="button" onClick={() => zoomButton(1 / 1.35)} title="Отдалить">
          −
        </button>
        <button type="button" className="fit" onClick={fit} title="Показать всю схему">
          Вся схема
        </button>
        <span className="zoom-value">{zoomLabel}</span>
      </div>

      <div className="hint">
        Колесо мыши — масштаб · перетаскивание — панорама · двойной щелчок — вся схема
      </div>
    </div>
  )
}

export default App
