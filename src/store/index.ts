// Единое хранилище приложения на Zustand.
//
// Принципы:
// - структура схемы и оперативное состояние — разные части стора: структуру
//   меняет только редактор (пока она вообще неизменна и приходит из scheme/),
//   оперативное состояние — редактор и диспетчер;
// - права проверяются в самих действиях через can(): даже если UI покажет
//   недоступный контрол, стор отклонит действие;
// - оперативное состояние персистится в localStorage; роль не персистится —
//   это сессионное/авторизационное состояние (позже придёт от бэкенда);
// - вне React (обработчики SVG/Konva) действия вызываются через
//   useAppStore.getState().toggleDevice(id).

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { can, DEFAULT_ROLE, type Action, type Role } from '../roles'
import { initialOperationalState, scheme as sourceScheme } from '../scheme'
import type { Scheme } from '../scheme'
import {
  addNote,
  removeNote,
  setAtsState,
  setDeviceState,
  setGrounding,
  toggleDeviceState,
  type AtsOperationalState,
  type DeviceState,
  type GroundingKind,
  type OperationalNote,
  type OperationalState,
} from '../scheme/operational'

export interface AppState {
  /** Роль текущей сессии. */
  role: Role
  /** Структура схемы (пока только чтение — данные из scheme/). */
  scheme: Scheme
  /** Оперативное состояние: положения аппаратов, заземления, АВР, заметки. */
  operational: OperationalState

  setRole: (role: Role) => void
  toggleDevice: (deviceId: string) => void
  setDeviceState: (deviceId: string, state: DeviceState) => void
  setGrounding: (deviceId: string, grounding: GroundingKind | null) => void
  setAtsState: (
    atsId: string,
    patch: Partial<Pick<AtsOperationalState, 'state' | 'position'>>,
  ) => void
  addNote: (text: string, deviceId?: string) => void
  removeNote: (noteId: string) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      role: DEFAULT_ROLE,
      scheme: sourceScheme,
      operational: initialOperationalState,

      setRole: (role) => set({ role }),

      toggleDevice: (deviceId) => {
        if (!can(get().role, 'toggleDevice')) return
        set((state) => ({ operational: toggleDeviceState(state.operational, deviceId) }))
      },

      setDeviceState: (deviceId, deviceState) => {
        if (!can(get().role, 'toggleDevice')) return
        set((state) => ({ operational: setDeviceState(state.operational, deviceId, deviceState) }))
      },

      setGrounding: (deviceId, grounding) => {
        if (!can(get().role, 'setGrounding')) return
        set((state) => ({ operational: setGrounding(state.operational, deviceId, grounding) }))
      },

      setAtsState: (atsId, patch) => {
        const role = get().role
        if ('position' in patch && !can(role, 'setAtsPosition')) return
        if ('state' in patch && !can(role, 'toggleDevice')) return
        set((state) => ({ operational: setAtsState(state.operational, atsId, patch) }))
      },

      addNote: (text, deviceId) => {
        if (!can(get().role, 'manageNotes')) return
        const { operational } = get()
        if (
          deviceId &&
          !operational.devices[deviceId] &&
          !operational.ats[deviceId]
        ) {
          return
        }
        set((state) => ({ operational: addNote(state.operational, text, deviceId) }))
      },

      removeNote: (noteId) => {
        if (!can(get().role, 'manageNotes')) return
        set((state) => ({ operational: removeNote(state.operational, noteId) }))
      },
    }),
    {
      name: 'op-diagrams:operational',
      version: 1,
      // Структура схемы не персистится: она приходит из scheme/.
      partialize: (state) => ({ operational: state.operational }),
      // Сохранённое состояние накладываем на исходное: новые аппараты из
      // структуры получают начальные значения, а не пропадают из стора.
      merge: (persisted, current) => {
        const saved = (persisted as { operational?: OperationalState } | undefined)?.operational
        if (!saved || saved.schemeId !== current.operational.schemeId) return current
        return {
          ...current,
          operational: {
            ...current.operational,
            ...saved,
            devices: { ...current.operational.devices, ...saved.devices },
            ats: { ...current.operational.ats, ...saved.ats },
            notes: Array.isArray(saved.notes) ? saved.notes : current.operational.notes,
          },
        }
      },
    },
  ),
)

// Селекторы для React-компонентов.
export const useRole = () => useAppStore((state) => state.role)

/** Можно ли текущей роли выполнить действие (для скрытия/блокировки контролов). */
export const useCan = (action: Action) => useAppStore((state) => can(state.role, action))

export const useOperational = () => useAppStore((state) => state.operational)

export const useDeviceOperational = (deviceId: string) =>
  useAppStore((state) => state.operational.devices[deviceId])

export const useAtsOperational = (atsId: string) =>
  useAppStore((state) => state.operational.ats[atsId])

export const useAtsPosition = (atsId: string) =>
  useAppStore((state) => state.operational.ats[atsId]?.position)

export const useNotes = (): OperationalNote[] => useAppStore((state) => state.operational.notes)
