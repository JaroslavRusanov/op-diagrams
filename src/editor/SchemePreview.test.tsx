import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createStore } from 'zustand/vanilla'
import { createDraftStore, DRAFT_KEY } from './draft'
import { emptyDocument, parseDocument } from './model'
import SchemePreview from './SchemePreview'
import { createOperationalStore } from './operationalStore'

describe('read-only scheme preview', () => {
  it('shows numbered busbar taps in the scheme preview', () => {
    const doc = { ...emptyDocument(), schemaVersion: '1.8', devices: [{
      id: 'bus', name: 'Шина', kind: 'busbar', voltageKv: 10, position: { x: 2, y: 3 }, length: 10,
      taps: [{ id: 'tap', offset: 3, number: '1А' }],
    }] }
    const draft = createDraftStore(() => ({ getItem: () => JSON.stringify(doc), setItem: () => {}, removeItem: () => {} }))
    const operational = createOperationalStore(draft, () => 'user')
    const html = renderToStaticMarkup(<SchemePreview draft={draft} operational={operational} role="user" />)
    expect(html).toContain('>1А</text>')
  })

  it('centres the voltage transformer label below the symbol', () => {
    const doc = { ...emptyDocument(), schemaVersion: '1.6', devices: [{
      id: 'vt', name: 'ТН1', kind: 'voltageTransformer', voltageKv: 10, position: { x: 2, y: 3 },
    }] }
    const draft = createDraftStore(() => ({ getItem: () => JSON.stringify(doc), setItem: () => {}, removeItem: () => {} }))
    const operational = createOperationalStore(draft, () => 'user')
    const html = renderToStaticMarkup(<SchemePreview draft={draft} operational={operational} role="user" />)
    expect(html).toContain('<text x="20" y="110" text-anchor="middle" dominant-baseline="hanging" class="scheme-preview-label">ТН1</text>')
  })

  it('renders a crossing symbol for independent lines', () => {
    const device = (id: string, x: number, y: number) => ({
      id, name: '', kind: 'breaker', voltageKv: 10, position: { x, y }, normalPosition: 'open',
    })
    const doc = { ...emptyDocument(), devices: [
      device('a', 0, 0), device('b', 20, 0), device('c', 10, -20), device('d', 10, 10),
    ], connections: [
      { id: 'h', from: { deviceId: 'a', portId: 'top' }, to: { deviceId: 'b', portId: 'top' }, route: { mode: 'auto' } },
      { id: 'v', from: { deviceId: 'c', portId: 'top' }, to: { deviceId: 'd', portId: 'top' }, route: { mode: 'auto' } },
    ] }
    const draft = createDraftStore(() => ({ getItem: () => JSON.stringify(doc), setItem: () => {}, removeItem: () => {} }))
    const operational = createOperationalStore(draft, () => 'user')
    const html = renderToStaticMarkup(<SchemePreview draft={draft} operational={operational} role="user" />)
    expect(html).toContain('A 5 5 0 0 1')
    expect(html).not.toContain('Не все пересечения линий оформлены однозначно')
  })

  it('warns when an automatic connection cannot be drawn and preserves manual paths with a warning', () => {
    const device = (id: string, x: number, y: number) => ({
      id, name: id, kind: 'breaker', voltageKv: 10, position: { x, y }, normalPosition: 'open',
    })
    const doc = { ...emptyDocument(), devices: [device('a', 0, 0), device('b', 30, 0), device('c', 0, -5)],
      connections: [{ id: 'wire', from: { deviceId: 'a', portId: 'top' },
        to: { deviceId: 'b', portId: 'top' }, route: { mode: 'auto' } }] }
    const render = (value: unknown) => {
      const draft = createDraftStore(() => ({ getItem: () => JSON.stringify(value), setItem: () => {}, removeItem: () => {} }))
      const operational = createOperationalStore(draft, () => 'user')
      return renderToStaticMarkup(<SchemePreview draft={draft} operational={operational} role="user" />)
    }
    const blocked = render(doc)
    expect(blocked).toContain('Некоторые автоматические связи не отображаются')
    expect(blocked).not.toContain('<polyline')
    const manual = render({ ...doc, connections: [{ ...doc.connections[0], route: { mode: 'manual', via: [] } }] })
    expect(manual).toContain('Некоторые ручные маршруты пересекают элементы')
    expect(manual).toContain('<polyline')
  })

  it('displays transformer power in МВА', () => {
    const doc = { ...emptyDocument(), schemaVersion: '1.4', devices: [{
      id: 'tr', name: 'Т1', kind: 'transformer', voltageKv: 10,
      position: { x: 2, y: 3 }, powerKva: 1250,
    }] }
    const draft = createDraftStore(() => ({
      getItem: () => JSON.stringify(doc), setItem: () => {}, removeItem: () => {},
    }))
    const operational = createOperationalStore(draft, () => 'user')
    const html = renderToStaticMarkup(<SchemePreview draft={draft} operational={operational} role="user" />)
    expect(html).toContain('1,25 МВА')
  })

  it('renders fractional transformer power without rounding or changing the JSON data', () => {
    const doc = { ...emptyDocument(), schemaVersion: '1.4', devices: [{
      id: 'tr', name: 'Т1', kind: 'transformer', voltageKv: 10,
      position: { x: 2, y: 3 }, powerKva: 630.1234,
    }] }
    const draft = createDraftStore(() => ({
      getItem: () => JSON.stringify(doc), setItem: () => {}, removeItem: () => {},
    }))
    const operational = createOperationalStore(draft, () => 'user')
    const html = renderToStaticMarkup(<SchemePreview draft={draft} operational={operational} role="user" />)
    expect(html).toContain('630,1234 кВА')
    expect(doc.devices[0]).toMatchObject({ powerKva: 630.1234 })
    const stored = JSON.parse(JSON.stringify(doc)) as unknown
    expect(parseDocument(stored)).toEqual(doc)
    expect((stored as typeof doc).devices[0]).toMatchObject({ powerKva: 630.1234 })
  })

  it('keeps multiline transformer names separate from power and within the preview', () => {
    const name = Array.from({ length: 20 }, (_, i) => `Строка ${i + 1}`).join('\n')
    const doc = { ...emptyDocument(), schemaVersion: '1.4', devices: [{
      id: 'tr', name, kind: 'transformer', voltageKv: 10,
      position: { x: 2, y: 60 }, powerKva: 1250,
    }] }
    const draft = createDraftStore(() => ({ getItem: () => JSON.stringify(doc), setItem: () => {}, removeItem: () => {} }))
    const operational = createOperationalStore(draft, () => 'user')
    const html = renderToStaticMarkup(<SchemePreview draft={draft} operational={operational} role="user" />)
    expect(html).toContain('<tspan x="80" dy="16">Строка 20</tspan>')
    expect(html).toContain('y="1027" class="scheme-preview-label"')
    const match = html.match(/viewBox="([^"]+)"/)
    expect(match).not.toBeNull()
    const [, top, , height] = match![1].split(' ').map(Number)
    expect(top + height).toBeGreaterThan(1027)
  })

  it('renders committed draft, not a transient preview or editor controls', () => {
    const data = new Map<string, string>([[DRAFT_KEY, JSON.stringify({
      ...emptyDocument(), devices: [{
        id: 'a', name: 'QF1', kind: 'breaker', voltageKv: 10,
        position: { x: 2, y: 3 }, normalPosition: 'open',
      }],
    })]])
    const draft = createDraftStore(() => ({
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => { data.set(key, value) },
      removeItem: key => { data.delete(key) },
    }))
    draft.getState().update(doc => ({ ...doc, devices: [] }), true)
    const operational = createOperationalStore(draft, () => 'user')
    const html = renderToStaticMarkup(<SchemePreview draft={draft} operational={operational} role="user" />)
    expect(html).toContain('QF1')
    expect(html).toContain('не телеметрия')
    expect(html).not.toContain('<button')
  })

  it('shows the same operational state to user and dispatcher, but the normal state to editor', () => {
    const data = new Map<string, string>([[DRAFT_KEY, JSON.stringify({
      ...emptyDocument(), devices: [{
        id: 'a', name: 'QF1', kind: 'breaker', voltageKv: 10,
        position: { x: 2, y: 3 }, normalPosition: 'closed',
      }],
    })]])
    const draft = createDraftStore(() => ({
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => { data.set(key, value) },
      removeItem: key => { data.delete(key) },
    }))
    const base = createOperationalStore(draft, () => 'dispatch')
    const operational = createStore<ReturnType<typeof base.getState>>(() => ({
      ...base.getState(), positions: { a: 'open' },
    }))
    const render = (role: 'user' | 'dispatch' | 'editor') =>
      renderToStaticMarkup(<SchemePreview draft={draft} operational={operational} role={role} />)
    const user = render('user')
    const dispatcher = render('dispatch')
    const editor = render('editor')
    expect(user).toContain('stroke="#008000"')
    expect(dispatcher).toContain('stroke="#008000"')
    expect(user).toContain('>?</text>')
    expect(dispatcher).toContain('>?</text>')
    expect(user).not.toContain('role="button"')
    expect(dispatcher).toContain('role="button"')
    expect(editor).toContain('stroke="#d50000"')
    expect(editor).not.toContain('>?</text>')
    expect(editor).not.toContain('role="button"')
  })

  it.each(['toString', 'constructor', '__proto__'])(
    'shows unknown rather than an inherited position for %s',
    id => {
      const data = new Map<string, string>([[DRAFT_KEY, JSON.stringify({
        ...emptyDocument(), devices: [{
          id, name: 'QF1', kind: 'breaker', voltageKv: 10,
          position: { x: 2, y: 3 }, normalPosition: 'open',
        }],
      })]])
      const draft = createDraftStore(() => ({
        getItem: key => data.get(key) ?? null,
        setItem: (key, value) => { data.set(key, value) },
        removeItem: key => { data.delete(key) },
      }))
      const operational = createOperationalStore(draft, () => 'dispatch')
      const html = renderToStaticMarkup(<SchemePreview draft={draft} operational={operational} role="dispatch" />)
      expect(html).toContain('оперативное положение не подтверждено')
      expect(html).toContain('stroke="#64748b"')
      expect(html).not.toContain('>?</text>')
    },
  )
})
