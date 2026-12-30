import { describe, expect, it } from 'vitest'
import { createDraftStore } from '../../src/editor/draft'
import { createOperationalStore, getOperationalPosition } from '../../src/editor/operationalStore'
import type { Role } from '../../src/roles'
import { memoryStorage } from '../fixtures/draftStorage'

describe('editor operational store', () => {
  it('keeps unknown separate from normal and checks permissions', () => {
    const storage = memoryStorage()
    const draft = createDraftStore(() => storage)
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

  it.each(['toString', 'constructor', '__proto__'])(
    'treats inherited key %s as unknown and toggles from the displayed normal position',
    id => {
      const storage = memoryStorage()
      const draft = createDraftStore(() => storage)
      draft.getState().update(doc => ({ ...doc, devices: [{
        id, name: 'QF', kind: 'breaker', voltageKv: 10,
        position: { x: 0, y: 0 }, normalPosition: 'open',
      }] }))
      const operational = createOperationalStore(draft, () => 'dispatch')
      expect(getOperationalPosition(operational.getState().positions, id)).toBeUndefined()
      operational.getState().toggle(id)
      expect(getOperationalPosition(operational.getState().positions, id)).toBe('closed')
      draft.getState().update(doc => ({ ...doc, name: 'Переименованная схема' }))
      expect(getOperationalPosition(operational.getState().positions, id)).toBe('closed')
      operational.getState().toggle(id)
      expect(getOperationalPosition(operational.getState().positions, id)).toBe('open')
      expect(draft.getState().doc.devices[0]).toMatchObject({ normalPosition: 'open' })
      draft.getState().replace({ ...draft.getState().doc })
      expect(getOperationalPosition(operational.getState().positions, id)).toBeUndefined()
    },
  )
})
