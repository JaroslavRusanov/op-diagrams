// Оперативное состояние схемы — то, что меняется при эксплуатации:
// положение коммутационных аппаратов, заземления, положение АВР, заметки.
//
// Структура (./types.ts) описывает, ЧТО есть на схеме, и меняется только
// редактором. Оперативное состояние накладывается поверх структуры по
// стабильным идентификаторам аппаратов, поэтому диспетчер физически не может
// изменить структуру: он пишет только в этот документ.

import type { Ats, Cell10kv, RuSection, Scheme } from './types'
import { createId } from '../utils/id'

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

/**
 * Состояние после переключения.
 * Контракт: `closed → open`, а `open`, `unknown` и `reserve` → `closed`
 * (для `unknown` это ручное задание положения, для `reserve` — ввод резерва).
 */
export function nextDeviceState(state: DeviceState): DeviceState {
  return state === 'closed' ? 'open' : 'closed'
}

/** Заземление допускается только на отключённом аппарате. */
export function canSetGrounding(
  device: Pick<DeviceOperationalState, 'state' | 'grounding'>,
  grounding: GroundingKind | null,
): boolean {
  if (grounding === null) return true
  return device.state === 'open' && device.grounding === null
}

/** Включение запрещено, пока на аппарате установлено заземление. */
export function canSetDeviceState(
  device: Pick<DeviceOperationalState, 'grounding'>,
  state: DeviceState,
): boolean {
  return device.grounding === null || state === 'open'
}

export function setDeviceState(
  operational: OperationalState,
  deviceId: string,
  state: DeviceState,
  now: string = new Date().toISOString(),
): OperationalState {
  const device = operational.devices[deviceId]
  if (!device || !canSetDeviceState(device, state)) return operational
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
  // АВР живут в operational.ats — заземление для них не моделируется.
  if (!device || !canSetGrounding(device, grounding)) return operational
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
  if (deviceId && !operational.devices[deviceId] && !operational.ats[deviceId]) {
    return operational
  }
  const note: OperationalNote = {
    id: createId(),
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

const DEVICE_STATES: readonly DeviceState[] = ['open', 'closed', 'reserve', 'unknown']
const GROUNDING_KINDS: readonly GroundingKind[] = ['ЗН', 'ПЗ']
const ATS_POSITIONS: readonly AtsPosition[] = ['enabled', 'disabled']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isDeviceState(value: unknown): value is DeviceState {
  return typeof value === 'string' && (DEVICE_STATES as readonly string[]).includes(value)
}

function isGroundingKind(value: unknown): value is GroundingKind {
  return typeof value === 'string' && (GROUNDING_KINDS as readonly string[]).includes(value)
}

function isAtsPosition(value: unknown): value is AtsPosition {
  return typeof value === 'string' && (ATS_POSITIONS as readonly string[]).includes(value)
}

function mergeDeviceEntry(
  base: DeviceOperationalState,
  saved: unknown,
): DeviceOperationalState {
  if (!isRecord(saved)) return base
  const state = isDeviceState(saved.state) ? saved.state : base.state
  const grounding = 'grounding' in saved
    ? saved.grounding === null
      ? null
      : isGroundingKind(saved.grounding)
        ? saved.grounding
        : base.grounding
    : base.grounding
  // Заземлённый аппарат не может быть включён: старые/битые данные чиним в пользу
  // безопасного отключённого состояния.
  const safeState = grounding !== null && state !== 'open' ? 'open' : state
  return { state: safeState, grounding }
}

function mergeAtsEntry(base: AtsOperationalState, saved: unknown): AtsOperationalState {
  if (!isRecord(saved)) return base
  return {
    state: isDeviceState(saved.state) ? saved.state : base.state,
    position: isAtsPosition(saved.position) ? saved.position : base.position,
  }
}

function sanitizeNotes(saved: unknown, validDeviceIds: ReadonlySet<string>): OperationalNote[] {
  if (!Array.isArray(saved)) return []
  const notes: OperationalNote[] = []
  const seen = new Set<string>()
  for (const item of saved) {
    if (!isRecord(item)) continue
    if (typeof item.id !== 'string' || !item.id || seen.has(item.id)) continue
    if (typeof item.text !== 'string' || !item.text.trim()) continue
    const rawDeviceId = item.deviceId
    if (rawDeviceId !== undefined) {
      if (typeof rawDeviceId !== 'string' || !validDeviceIds.has(rawDeviceId)) continue
    }
    const note: OperationalNote = {
      id: item.id,
      text: item.text.trim(),
      ...(typeof rawDeviceId === 'string' && rawDeviceId ? { deviceId: rawDeviceId } : {}),
      ...(typeof item.createdAt === 'string' ? { createdAt: item.createdAt } : {}),
    }
    seen.add(note.id)
    notes.push(note)
  }
  return notes
}

/**
 * Накладывает сохранённое оперативное состояние на исходное:
 * - при другом schemeId возвращает исходное состояние;
 * - мержит каждую запись аппарата/АВР по id, сохраняя новые поля из структуры;
 * - отбрасывает записи удалённых аппаратов и «осиротевшие» заметки;
 * - восстанавливает инвариант «заземлённый аппарат отключён».
 */
export function mergeOperationalState(current: OperationalState, saved: unknown): OperationalState {
  if (!isRecord(saved) || saved.schemeId !== current.schemeId) return current
  const savedDevices = isRecord(saved.devices) ? saved.devices : {}
  const savedAts = isRecord(saved.ats) ? saved.ats : {}

  const devices: Record<string, DeviceOperationalState> = {}
  for (const id of Object.keys(current.devices)) {
    const base = current.devices[id]
    devices[id] = mergeDeviceEntry(base, savedDevices[id])
  }

  const ats: Record<string, AtsOperationalState> = {}
  for (const id of Object.keys(current.ats)) {
    const base = current.ats[id]
    ats[id] = mergeAtsEntry(base, savedAts[id])
  }

  const validDeviceIds = new Set([...Object.keys(devices), ...Object.keys(ats)])
  const notes = sanitizeNotes(saved.notes, validDeviceIds)
  const updatedAt = typeof saved.updatedAt === 'string' ? saved.updatedAt : current.updatedAt

  return {
    schemaVersion: current.schemaVersion,
    schemeId: current.schemeId,
    updatedAt,
    devices,
    ats,
    notes,
  }
}
