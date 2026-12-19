import { createStore } from 'zustand/vanilla'
import type { StoreApi } from 'zustand'
import { can } from '../roles'
import type { Role } from '../roles'
import type { DraftStore } from './draft'
import type { Device } from './model'

export type OperationalPosition = 'open' | 'closed' | 'unknown'
export function isSwitch(device: Device): boolean {
  return device.kind !== 'busbar' && device.kind !== 'transformer'
}

interface OperationalStore {
  positions: Partial<Record<string, 'open' | 'closed'>>
  setPosition: (id: string, value: 'open' | 'closed') => void
  toggle: (id: string) => void
}

export function getOperationalPosition(
  positions: OperationalStore['positions'],
  id: string,
): 'open' | 'closed' | undefined {
  return Object.prototype.hasOwnProperty.call(positions, id) ? positions[id] : undefined
}

/** Educational state only; it is not telemetry or an operational control system. */
export function createOperationalStore(draft: StoreApi<DraftStore>, getRole: () => Role) {
  const store = createStore<OperationalStore>((set, get) => ({
    positions: {},
    setPosition: (id, value) => {
      if (!can(getRole(), 'toggleDevice')) return
      const device = draft.getState().committed.devices.find(item => item.id === id)
      if (!device || !isSwitch(device) || (device.kind === 'carriage' && device.carriagePosition !== 'work' && value === 'closed')) return
      set(state => ({ positions: { ...state.positions, [id]: value } }))
    },
    toggle: id => {
      if (!can(getRole(), 'toggleDevice')) return
      const device = draft.getState().committed.devices.find(item => item.id === id)
      if (!device || device.kind === 'busbar' || device.kind === 'transformer') return
      const displayed = getOperationalPosition(get().positions, id) ?? device.normalPosition
      get().setPosition(id, displayed === 'open' ? 'closed' : 'open')
    },
  }))
  let previous = draft.getState()
  draft.subscribe(next => {
    if (next.committed === previous.committed && next.revision === previous.revision) return
    const reset = next.revision !== previous.revision
    const old = new Map(previous.committed.devices.map(device => [device.id, device.kind]))
    const current = new Map(next.committed.devices.map(device => [device.id, device.kind]))
    store.setState(state => ({
      positions: reset ? {} : Object.fromEntries(Object.entries(state.positions).filter(([id]) => old.get(id) !== undefined && old.get(id) === current.get(id))),
    }))
    previous = next
  })
  return store
}
