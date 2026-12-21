import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createStore } from 'zustand/vanilla'
import { createDraftStore, DRAFT_KEY } from './draft'
import { emptyDocument } from './model'
import SchemePreview from './SchemePreview'
import { createOperationalStore } from './operationalStore'

describe('read-only scheme preview', () => {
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
    expect(html).toContain('A 5 5 0 0 1 105 0')
    expect(html).not.toContain('Не все пересечения линий оформлены однозначно')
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
