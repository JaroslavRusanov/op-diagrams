import { deviceBounds } from './marquee'
import { resolvePort, routePoints, type Connection, type Document, type Point, type PortRef } from './model'

type Bounds = { left: number; right: number; top: number; bottom: number }
export type RoutedConnection = { points: Point[]; issue: 'blocked' | 'limit' | 'manual' | null }

const CLEARANCE = 1
const MAX_NODES = 4096
const MAX_CHECKS = 300_000
const cache = new WeakMap<Document, Map<string, RoutedConnection>>()

function obstacles(doc: Document, connection: Pick<Connection, 'from' | 'to'>): Bounds[] {
  return doc.devices.filter(device => device.id !== connection.from.deviceId && device.id !== connection.to.deviceId)
    .map(device => {
      const bounds = deviceBounds(device)
      return { left: bounds.left - CLEARANCE, right: bounds.right + CLEARANCE,
        top: bounds.top - CLEARANCE, bottom: bounds.bottom + CLEARANCE }
    })
}

function inside(point: Point, box: Bounds): boolean {
  return point.x > box.left && point.x < box.right && point.y > box.top && point.y < box.bottom
}

function crosses(a: Point, b: Point, box: Bounds): boolean {
  if (a.x === b.x) return a.x > box.left && a.x < box.right &&
    Math.max(a.y, b.y) > box.top && Math.min(a.y, b.y) < box.bottom
  if (a.y === b.y) return a.y > box.top && a.y < box.bottom &&
    Math.max(a.x, b.x) > box.left && Math.min(a.x, b.x) < box.right
  return true
}

function intersects(points: Point[], boxes: Bounds[]): boolean {
  return points.some((point, index) => index > 0 && boxes.some(box => crosses(points[index - 1], point, box))) ||
    (points.length === 1 && boxes.some(box => inside(points[0], box)))
}

function terminalBounds(doc: Document, ref: PortRef | null): Bounds | null {
  const device = doc.devices.find(item => item.id === ref?.deviceId)
  return device ? deviceBounds(device) : null
}

function crossesTerminal(points: Point[], box: Bounds | null, atStart: boolean, busbar = false): boolean {
  if (!box || points.length < 2) return false
  const terminal = atStart ? points[0] : points[points.length - 1]
  const adjacentPoint = atStart ? points[1] : points[points.length - 2]
  if (busbar && terminal.x !== adjacentPoint.x) return true
  return points.some((point, index) => {
    if (!index || !crosses(points[index - 1], point, box)) return false
    const adjacent = atStart ? index === 1 : index === points.length - 1
    const outside = atStart ? point : points[index - 1]
    const straightExit = terminal.x === outside.x || terminal.y === outside.y
    return !(adjacent && inside(terminal, box) && !inside(outside, box) && straightExit)
  })
}

function simplify(points: Point[]): Point[] {
  const result: Point[] = []
  for (const point of points) {
    const last = result.at(-1), before = result.at(-2)
    if (last && last.x === point.x && last.y === point.y) continue
    if (before && last && ((before.x === last.x && last.x === point.x) || (before.y === last.y && last.y === point.y))) result.pop()
    result.push(point)
  }
  return result
}

function findPath(start: Point, end: Point, boxes: Bounds[]): RoutedConnection {
  if (boxes.some(box => inside(start, box) || inside(end, box))) return { points: [], issue: 'blocked' }
  const xs = [...new Set([start.x, end.x, ...boxes.flatMap(box => [box.left, box.right])])].sort((a, b) => a - b)
  const ys = [...new Set([start.y, end.y, ...boxes.flatMap(box => [box.top, box.bottom])])].sort((a, b) => a - b)
  if (xs.length * ys.length > MAX_NODES) return { points: [], issue: 'limit' }
  const width = xs.length
  const index = (x: number, y: number) => y * width + x
  const startIndex = index(xs.indexOf(start.x), ys.indexOf(start.y))
  const endIndex = index(xs.indexOf(end.x), ys.indexOf(end.y))
  const count = width * ys.length * 2
  const distance = new Float64Array(count).fill(Infinity)
  const turns = new Uint32Array(count).fill(0xffffffff)
  const previous = new Int32Array(count).fill(-1)
  type Entry = { state: number; distance: number; turns: number }
  const queue: Entry[] = []
  const less = (a: Entry, b: Entry) => a.distance < b.distance ||
    (a.distance === b.distance && (a.turns < b.turns || (a.turns === b.turns && a.state < b.state)))
  const push = (entry: Entry) => {
    queue.push(entry)
    let child = queue.length - 1
    while (child > 0) {
      const parent = Math.floor((child - 1) / 2)
      if (!less(queue[child], queue[parent])) break
      ;[queue[child], queue[parent]] = [queue[parent], queue[child]]
      child = parent
    }
  }
  const pop = (): Entry => {
    const first = queue[0], last = queue.pop()!
    if (queue.length) {
      queue[0] = last
      let parent = 0
      while (true) {
        const left = parent * 2 + 1, right = left + 1
        let next = parent
        if (left < queue.length && less(queue[left], queue[next])) next = left
        if (right < queue.length && less(queue[right], queue[next])) next = right
        if (next === parent) break
        ;[queue[parent], queue[next]] = [queue[next], queue[parent]]
        parent = next
      }
    }
    return first
  }
  for (const direction of [0, 1]) {
    const state = startIndex * 2 + direction
    distance[state] = 0
    turns[state] = 0
    push({ state, distance: 0, turns: 0 })
  }
  let checks = 0
  while (queue.length) {
    const entry = pop()
    const current = entry.state, node = Math.floor(current / 2)
    if (entry.distance !== distance[current] || entry.turns !== turns[current]) continue
    if (node === endIndex) {
      const path: Point[] = []
      for (let at = current; at !== -1; at = previous[at]) {
        const point = Math.floor(at / 2)
        path.push({ x: xs[point % width], y: ys[Math.floor(point / width)] })
      }
      return { points: simplify(path.reverse()), issue: null }
    }
    const x = node % width, y = Math.floor(node / width)
    const a = { x: xs[x], y: ys[y] }
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx < 0 || nx >= width || ny < 0 || ny >= ys.length) continue
      const direction = nx === x ? 1 : 0
      const next = index(nx, ny) * 2 + direction
      const b = { x: xs[nx], y: ys[ny] }
      let blocked = false
      for (const box of boxes) {
        if (++checks > MAX_CHECKS) return { points: [], issue: 'limit' }
        if (crosses(a, b, box)) { blocked = true; break }
      }
      if (blocked) continue
      const cost = distance[current] + Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
      const nextTurns = turns[current] + (current % 2 === direction ? 0 : 1)
      if (cost < distance[next] || (cost === distance[next] && nextTurns < turns[next])) {
        distance[next] = cost
        turns[next] = nextTurns
        previous[next] = current
        push({ state: next, distance: cost, turns: nextTurns })
      }
    }
  }
  return { points: [], issue: 'blocked' }
}

type ExitSide = 'top' | 'bottom' | 'left' | 'right'

function inflate(box: Bounds): Bounds {
  return { left: box.left - CLEARANCE, right: box.right + CLEARANCE,
    top: box.top - CLEARANCE, bottom: box.bottom + CLEARANCE }
}

function exitSides(point: Point, box: Bounds, busbar: boolean, portId: string | null): ExitSide[] {
  if (busbar) return ['top', 'bottom']
  if (portId === 'bottom' && point.y < box.bottom) {
    if (point.x <= box.left) return ['left']
    if (point.x >= box.right) return ['right']
  }
  return [portId === 'bottom' ? 'bottom' : 'top']
}

function exits(point: Point, box: Bounds | null, sides: ExitSide[]): Point[] {
  if (!box) return [point]
  return sides.map(side => side === 'top' ? { x: point.x, y: box.top }
    : side === 'bottom' ? { x: point.x, y: box.bottom }
      : side === 'left' ? { x: box.left, y: point.y } : { x: box.right, y: point.y })
}

function searchNearby(start: Point, end: Point, boxes: Bounds[]): RoutedConnection {
  const region = { left: Math.min(start.x, end.x) - 10, right: Math.max(start.x, end.x) + 10,
    top: Math.min(start.y, end.y) - 10, bottom: Math.max(start.y, end.y) + 10 }
  const selected = boxes.filter(box => box.left <= region.right && box.right >= region.left &&
    box.top <= region.bottom && box.bottom >= region.top)
  for (let attempt = 0; attempt <= boxes.length; attempt++) {
    const result = findPath(start, end, selected)
    if (result.issue) return result
    const missed = boxes.filter(box => !selected.includes(box) && intersects(result.points, [box]))
    if (!missed.length) return result
    selected.push(...missed)
  }
  return { points: [], issue: 'limit' }
}

function automaticRoute(start: Point, end: Point, boxes: Bounds[], startBox: Bounds | null, endBox: Bounds | null,
  startBus: boolean, endBus: boolean, startPort: string | null, endPort: string | null): RoutedConnection {
  const original = routePoints(start, end, { mode: 'auto' })
  const clear = (points: Point[]) => !intersects(points, boxes) &&
    !crossesTerminal(points, startBox, true, startBus) && !crossesTerminal(points, endBox, false, endBus)
  if (clear(original)) {
    if (original.length > 3) {
      for (const corner of [{ x: start.x, y: end.y }, { x: end.x, y: start.y }]) {
        const candidate = simplify([start, corner, end])
        if (clear(candidate)) return { points: candidate, issue: null }
      }
    }
    return { points: original, issue: null }
  }
  const startZone = startBox ? inflate(startBox) : null
  const endZone = endBox ? inflate(endBox) : null
  const allBoxes = [...boxes, ...(startZone ? [startZone] : []), ...(endZone ? [endZone] : [])]
  const startSides = startBox ? exitSides(start, startBox, startBus, startPort) : []
  const endSides = endBox ? exitSides(end, endBox, endBus, endPort) : []
  let best: Point[] | null = null
  let limited = false
  for (const a of exits(start, startZone, startSides)) for (const b of exits(end, endZone, endSides)) {
    if (intersects([start, a], [...boxes, ...(endZone ? [endZone] : [])]) ||
        intersects([b, end], [...boxes, ...(startZone ? [startZone] : [])])) continue
    const result = searchNearby(a, b, allBoxes)
    if (result.issue === 'limit') limited = true
    if (result.issue) continue
    const points = simplify([start, ...result.points, end])
    if (crossesTerminal(points, startZone, true, startBus) || crossesTerminal(points, endZone, false, endBus)) continue
    const length = (route: Point[]) => route.slice(1).reduce((sum, point, i) =>
      sum + Math.abs(point.x - route[i].x) + Math.abs(point.y - route[i].y), 0)
    if (!best || length(points) < length(best) || (length(points) === length(best) && points.length < best.length)) best = points
  }
  return best ? { points: best, issue: null } : { points: [], issue: limited ? 'limit' : 'blocked' }
}

export function connectionRoute(doc: Document, connection: Connection): RoutedConnection {
  let routes = cache.get(doc)
  if (!routes) { routes = new Map(); cache.set(doc, routes) }
  const cached = routes.get(connection.id)
  if (cached) return cached
  const start = resolvePort(doc, connection.from), end = resolvePort(doc, connection.to)
  if (!start || !end) return { points: [], issue: 'blocked' }
  const boxes = obstacles(doc, connection)
  const startBox = terminalBounds(doc, connection.from), endBox = terminalBounds(doc, connection.to)
  const startBus = doc.devices.some(device => device.id === connection.from.deviceId && device.kind === 'busbar')
  const endBus = doc.devices.some(device => device.id === connection.to.deviceId && device.kind === 'busbar')
  const points = routePoints(start, end, connection.route)
  const collision = intersects(points, boxes) || crossesTerminal(points, startBox, true, startBus) || crossesTerminal(points, endBox, false, endBus)
  const result: RoutedConnection = connection.route.mode === 'manual'
    ? { points, issue: collision ? 'manual' : null }
    : automaticRoute(start, end, boxes, startBox, endBox, startBus, endBus, connection.from.portId, connection.to.portId)
  routes.set(connection.id, result)
  return result
}

export function previewRoute(doc: Document, from: PortRef, end: Point, target?: PortRef | null): RoutedConnection {
  const start = resolvePort(doc, from)
  if (!start) return { points: [], issue: 'blocked' }
  const boxes = obstacles(doc, { from, to: target ?? { deviceId: '', portId: '' } })
  const startBus = doc.devices.some(device => device.id === from.deviceId && device.kind === 'busbar')
  const endBus = doc.devices.some(device => device.id === target?.deviceId && device.kind === 'busbar')
  return automaticRoute(start, end, boxes, terminalBounds(doc, from), terminalBounds(doc, target ?? null), startBus, endBus,
    from.portId, target?.portId ?? null)
}
