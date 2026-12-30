import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ConnectionLayer } from '../../src/editor/ConnectionLayer'
import { createDraftStore } from '../../src/editor/draft'
import { emptyDocument, isPowerLineConnection, type Document } from '../../src/editor/model'
import { createOperationalStore } from '../../src/editor/operationalStore'
import SchemePreview from '../../src/editor/SchemePreview'

const doc: Document = { ...emptyDocument(), schemaVersion: '1.6', devices: [
  { id: 'a', name: 'Муфта 1', kind: 'lineTermination', lineType: 'cable', voltageKv: 10, position: { x: 0, y: 0 } },
  { id: 'b', name: 'Муфта 2', kind: 'lineTermination', lineType: 'cable', voltageKv: 10, position: { x: 30, y: 0 } },
  { id: 'c', name: 'Выключатель', kind: 'breaker', voltageKv: 10, position: { x: 60, y: 0 }, normalPosition: 'closed' },
], connections: [
  { id: 'lep', from: { deviceId: 'a', portId: 'bottom' }, to: { deviceId: 'b', portId: 'bottom' }, route: { mode: 'auto' } },
  { id: 'wire', from: { deviceId: 'b', portId: 'top' }, to: { deviceId: 'c', portId: 'top' }, route: { mode: 'auto' } },
] }

describe('power line rendering', () => {
  it('distinguishes a line between terminations from an ordinary connection', () => {
    expect(isPowerLineConnection(doc, doc.connections[0])).toBe(true)
    expect(isPowerLineConnection(doc, doc.connections[1])).toBe(false)
    const render = (selectedId: string | null, paths = new Map<string, string>()) => renderToStaticMarkup(
      <svg><ConnectionLayer doc={doc} paths={paths} selectedId={selectedId} zoom={1} onSegmentPointerDown={() => {}} /></svg>)
    const normal = render(null)
    expect(normal).toMatch(/<polyline[^>]*stroke-width="4"/)
    expect(normal).toMatch(/<polyline[^>]*stroke-width="2"/)
    expect(render('lep')).toMatch(/<polyline[^>]*stroke-width="6"/)
    expect(render(null, new Map([['lep', 'M0 0 L1 1']]))).toMatch(/<path[^>]*stroke-width="4"/)
  })

  it('uses the same widths and voltage color in the scheme preview', () => {
    const draft = createDraftStore(() => ({ getItem: () => JSON.stringify(doc), setItem: () => {}, removeItem: () => {} }))
    const operational = createOperationalStore(draft, () => 'user')
    const html = renderToStaticMarkup(<SchemePreview draft={draft} operational={operational} role="user" />)
    expect(html).toMatch(/<polyline[^>]*stroke="#6600CC" stroke-width="4"/)
    expect(html).toMatch(/<polyline[^>]*stroke="#6600CC" stroke-width="2"/)
  })
})
