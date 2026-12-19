import { describe, expect, it } from 'vitest'
import { createDraftStore } from './draft'
import { createOperationalStore } from './operationalStore'
import type { Role } from '../roles'

describe('editor operational store', () => {
  it('keeps unknown separate from normal and checks permissions', () => {
    const storage = new Map<string, string>()
    const draft = createDraftStore(() => ({
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => { storage.set(key, value) },
      removeItem: key => { storage.delete(key) },
    }))
    draft.getState().update(doc => ({ ...doc, devices: [{
      id: 'a', name: 'QF', kind: 'breaker', voltageKv: 10,
      position: { x: 0, y: 0 }, normalPosition: 'closed',
    }] }))
    let role: Role = 'user'
    const sim = createOperationalStore(draft, () => role)
    sim.getState().setPosition('a', 'open')
    expect(sim.getState().positions.a).toBeUndefined()
    role = 'dispatch'
    sim.getState().toggle('a')
    expect(sim.getState().positions.a).toBe('open')
    expect(draft.getState().doc.devices[0]).toMatchObject({ normalPosition: 'closed' })
    sim.getState().toggle('a')
    expect(sim.getState().positions.a).toBe('closed')
    expect(draft.getState().doc.devices[0]).toMatchObject({ normalPosition: 'closed' })
    role = 'user'
    sim.getState().toggle('a')
    expect(sim.getState().positions.a).toBe('closed')
    draft.getState().replace({ ...draft.getState().doc })
    expect(sim.getState().positions.a).toBeUndefined()
  })
})
