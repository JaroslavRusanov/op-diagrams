import { useRef, useState } from 'react'
import type { Camera } from './camera'
import type { Document, Point, PortRef } from './model'
import type { PendingTap } from './prepareConnection'
import type { Busbar, BusbarSide } from './resizeBusbar'

export type Drag = { kind: 'device'; id: string; start: Point; position: Point } |
  { kind: 'group'; start: Point; ids: string[]; original: Document; revision: number } |
  { kind: 'wire'; start: Point; from: PortRef; tap: PendingTap } |
  { kind: 'segment'; id: string; start: Point; points: Point[]; index: number } |
  { kind: 'resizeBus'; id: string; start: Point; side: BusbarSide; original: Busbar }

export function useGestureState() {
  const [hover, setHover] = useState<Point | null>(null)
  const [hoverExact, setHoverExact] = useState<Point | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [marquee, setMarquee] = useState<{ start: Point; end: Point } | null>(null)
  const spaceRef = useRef(false)
  const marqueeRef = useRef<{ start: Point; end: Point; clientX: number; clientY: number; moved: boolean } | null>(null)
  const panRef = useRef<{ x: number; y: number; camera: Camera } | null>(null)
  const lastPanRef = useRef(-Infinity)
  const captureRef = useRef<number | null>(null)
  const movedRef = useRef(false)
  return { hover, setHover, hoverExact, setHoverExact, drag, setDrag, marquee, setMarquee,
    spaceRef, marqueeRef, panRef, lastPanRef, captureRef, movedRef }
}
