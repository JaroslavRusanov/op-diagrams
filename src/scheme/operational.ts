// Оперативное состояние схемы — то, что меняется при эксплуатации:
// положение коммутационных аппаратов, заземления, положение АВР, заметки.
//
// Структура (./types.ts) описывает, ЧТО есть на схеме, и меняется только
// редактором. Оперативное состояние накладывается поверх структуры по
// стабильным идентификаторам аппаратов, поэтому диспетчер физически не может
// изменить структуру: он пишет только в этот документ.

import type { Ats, Cell10kv, RuSection, Scheme } from './types'

/** Состояние коммутационного аппарата на оперативной схеме. */
export type DeviceState = 'open' | 'closed' | 'reserve' | 'unknown'

/** Вид заземляющего устройства: ЗН — заземляющий нож, ПЗ — переносное заземление. */
export type GroundingKind = 'ЗН' | 'ПЗ'

/** Положение АВР: введён в работу / выведен из работы. */
export type AtsPosition = 'enabled' | 'disabled'

export interface DeviceOperationalState {
  state: DeviceState
  /** Установленное заземление или null, если его нет. */
  grounding: GroundingKind | null
}

export interface AtsOperationalState {
  /** Положение коммутационного аппарата АВР. */
  state: DeviceState
  /** Введён ли АВР в работу. */
  position: AtsPosition
}

/** Заметка диспетчера; структуру схемы не меняет. */
export interface OperationalNote {
  id: string
  text: string
  /** Аппарат, к которому относится заметка; без него — заметка по схеме. */
  deviceId?: string
  createdAt?: string
}

export interface OperationalState {
  schemaVersion: string
  /** Идентификатор схемы, к которой относится состояние. */
  schemeId: string
  updatedAt: string | null
  /** Ключ — идентификатор аппарата из operationalId. */
  devices: Record<string, DeviceOperationalState>
  /** Ключ — идентификатор АВР из operationalId. */
  ats: Record<string, AtsOperationalState>
  notes: OperationalNote[]
}

/** Стабильные идентификаторы аппаратов: структура и состояние связываются по ним. */
export const operationalId = {
  cell: (cellId: string) => `cell:${cellId}`,
  mainBreaker: (sectionId: string) => `mainBreaker:${sectionId}`,
  sectionBreaker: (sectionId: string) => `sectionBreaker:${sectionId}`,
  feeder: (sectionId: string, n: number) => `feeder:${sectionId}:${n}`,
  ats: (atsId: string) => `ats:${atsId}`,
} as const

const SCHEMA_VERSION = '1.0'

/** Состояние, записанное в исходном документе (до разделения структуры и состояния). */
interface SourceState {
  state?: DeviceState
}

function sourceState(device: unknown): DeviceState {
  return (device as SourceState).state ?? 'unknown'
}

/**
 * Собирает оперативное состояние из структуры, унаследовав положения
 * аппаратов, записанные в исходном документе.
 */
export function deriveOperationalState(scheme: Scheme, schemeId: string): OperationalState {
  const devices: Record<string, DeviceOperationalState> = {}
  const ats: Record<string, AtsOperationalState> = {}

  const addCell = (cell: Cell10kv) => {
    devices[operationalId.cell(cell.id)] = { state: sourceState(cell), grounding: null }
  }

  const addSection = (section: RuSection) => {
    devices[operationalId.mainBreaker(section.id)] = { state: 'unknown', grounding: null }
    devices[operationalId.sectionBreaker(section.id)] = {
      state: sourceState(section.sectionBreaker),
      grounding: null,
    }
    for (const feeder of section.feeders) {
      devices[operationalId.feeder(section.id, feeder.n)] = {
        state: sourceState(feeder),
        grounding: null,
      }
    }
  }

  const addAts = (item: Ats) => {
    ats[operationalId.ats(item.id)] = {
      state: sourceState(item),
      position: 'enabled',
    }
  }

  const addSubstation = (substation: Scheme['substations'][number]) => {
    substation.cells10kv.forEach(addCell)
    substation.ruSections.forEach(addSection)
    substation.ats.forEach(addAts)
  }

  scheme.cells10kv.forEach(addCell)
  scheme.ruSections.forEach(addSection)
  scheme.ats.forEach(addAts)
  scheme.substations.forEach(addSubstation)

  return {
    schemaVersion: SCHEMA_VERSION,
    schemeId,
    updatedAt: null,
    devices,
    ats,
    notes: [],
  }
}

export function getDeviceState(
  operational: OperationalState,
  deviceId: string,
): DeviceOperationalState | undefined {
  return operational.devices[deviceId]
}

export function getAtsState(
  operational: OperationalState,
  atsId: string,
): AtsOperationalState | undefined {
  return operational.ats[atsId]
}

/** Состояние после переключения: включён ↔ отключён. */
export function nextDeviceState(state: DeviceState): DeviceState {
  return state === 'closed' ? 'open' : 'closed'
}

export function setDeviceState(
  operational: OperationalState,
  deviceId: string,
  state: DeviceState,
  now: string = new Date().toISOString(),
): OperationalState {
  const device = operational.devices[deviceId]
  if (!device) return operational
  return {
    ...operational,
    updatedAt: now,
    devices: { ...operational.devices, [deviceId]: { ...device, state } },
  }
}

export function toggleDeviceState(
  operational: OperationalState,
  deviceId: string,
  now: string = new Date().toISOString(),
): OperationalState {
  const device = operational.devices[deviceId]
  if (!device) return operational
  return setDeviceState(operational, deviceId, nextDeviceState(device.state), now)
}

export function setGrounding(
  operational: OperationalState,
  deviceId: string,
  grounding: GroundingKind | null,
  now: string = new Date().toISOString(),
): OperationalState {
  const device = operational.devices[deviceId]
  if (!device) return operational
  return {
    ...operational,
    updatedAt: now,
    devices: { ...operational.devices, [deviceId]: { ...device, grounding } },
  }
}

export function setAtsState(
  operational: OperationalState,
  atsId: string,
  patch: Partial<Pick<AtsOperationalState, 'state' | 'position'>>,
  now: string = new Date().toISOString(),
): OperationalState {
  const current = operational.ats[atsId]
  if (!current) return operational
  return {
    ...operational,
    updatedAt: now,
    ats: { ...operational.ats, [atsId]: { ...current, ...patch } },
  }
}

export function addNote(
  operational: OperationalState,
  text: string,
  deviceId?: string,
  now: string = new Date().toISOString(),
): OperationalState {
  const trimmed = text.trim()
  if (!trimmed) return operational
  const note: OperationalNote = {
    id: crypto.randomUUID(),
    text: trimmed,
    createdAt: now,
    ...(deviceId ? { deviceId } : {}),
  }
  return {
    ...operational,
    updatedAt: now,
    notes: [...operational.notes, note],
  }
}

export function removeNote(
  operational: OperationalState,
  noteId: string,
  now: string = new Date().toISOString(),
): OperationalState {
  if (!operational.notes.some((note) => note.id === noteId)) return operational
  return {
    ...operational,
    updatedAt: now,
    notes: operational.notes.filter((note) => note.id !== noteId),
  }
}

export function notesForDevice(operational: OperationalState, deviceId: string): OperationalNote[] {
  return operational.notes.filter((note) => note.deviceId === deviceId)
}
