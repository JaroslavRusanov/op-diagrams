import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Scheme } from '../../src/scheme/types'
import {
  addNote,
  deriveOperationalState,
  mergeOperationalState,
  nextDeviceState,
  notesForDevice,
  operationalId,
  removeNote,
  setAtsState,
  setDeviceState,
  setGrounding,
  toggleDeviceState,
  type OperationalState,
} from '../../src/scheme/operational'

const cells = [
  { id: 'example-open', number: 1, name: '', busbar: '', kind: 'feeder' as const, device: '', x: null, ct: null, cable: null, lengthM: null, state: 'open' },
  { id: 'example-closed', number: 2, name: '', busbar: '', kind: 'feeder' as const, device: '', x: null, ct: null, cable: null, lengthM: null, state: 'closed' },
]
const ats: Array<Scheme['ats'][number] & { state: string }> = [
  { id: 'example-ats', name: '', between: ['', ''], device: '', state: 'open' },
]
const raw = {
  schemaVersion: '1',
  meta: {
    title: 'Учебная схема', object: 'Пример', organization: '', sourceFile: '',
    sourcePages: 0, voltageLevels: [], extraction: { method: '', fidelity: '', extractedAt: '' },
    legend: { red: '', green: '' },
  },
  supplyInputs: [], busbars: [], transformers: [], substations: [],
  cells10kv: cells,
  ats,
  ruSections: [{
    id: 'example-section', name: '', busbar: '', mainBreaker: { name: '', ratingA: 0 },
    ct: '', sectionBreaker: { name: '', ratingA: 0, x: 0 }, x: 0, feeders: [],
  }],
} satisfies Scheme
const initialOperationalState = deriveOperationalState(raw, 'example')
const OPEN_CELL = operationalId.cell('example-open')
const CLOSED_CELL = operationalId.cell('example-closed')
const MAIN_BREAKER = operationalId.mainBreaker('example-section')
const ATS = operationalId.ats('example-ats')

describe('deriveOperationalState', () => {
  it('собирает устройства, АВР и вводные выключатели из исходных данных', () => {
    const state = deriveOperationalState(raw, 'example')
    expect(state.schemeId).toBe('example')
    expect(state.devices[CLOSED_CELL]).toEqual({
      state: 'closed',
      grounding: null,
    })
    expect(state.devices[MAIN_BREAKER]).toEqual({ state: 'unknown', grounding: null })
    expect(state.ats[ATS]).toEqual({ state: 'open', position: 'enabled' })
    expect(state.notes).toEqual([])
    expect(initialOperationalState.devices[CLOSED_CELL]).toEqual({
      state: 'closed',
      grounding: null,
    })
  })
})

describe('положение аппаратов', () => {
  it('контракт nextDeviceState: closed → open, остальные → closed', () => {
    expect(nextDeviceState('closed')).toBe('open')
    expect(nextDeviceState('open')).toBe('closed')
    expect(nextDeviceState('unknown')).toBe('closed')
    expect(nextDeviceState('reserve')).toBe('closed')
  })

  it('переключает и сохраняет состояние', () => {
    const state = initialOperationalState
    expect(state.devices[CLOSED_CELL].state).toBe('closed')
    const opened = toggleDeviceState(state, CLOSED_CELL)
    expect(opened.devices[CLOSED_CELL].state).toBe('open')
    const closed = toggleDeviceState(opened, CLOSED_CELL)
    expect(closed.devices[CLOSED_CELL].state).toBe('closed')
  })

  it('не меняет состояние неизвестного аппарата', () => {
    const state = initialOperationalState
    expect(setDeviceState(state, 'cell:NOPE', 'closed')).toBe(state)
    expect(toggleDeviceState(state, 'cell:NOPE')).toBe(state)
  })
})

describe('инвариант заземления', () => {
  it('заземление ставится только на отключённый аппарат', () => {
    const state = initialOperationalState
    expect(state.devices[CLOSED_CELL].state).toBe('closed')

    const rejected = setGrounding(state, CLOSED_CELL, 'ЗН')
    expect(rejected).toBe(state)

    const grounded = setGrounding(state, OPEN_CELL, 'ПЗ')
    expect(grounded.devices[OPEN_CELL]).toEqual({ state: 'open', grounding: 'ПЗ' })
  })

  it('нельзя поставить второе заземление или заземлить unknown/reserve/АВР', () => {
    const state = initialOperationalState
    const grounded = setGrounding(state, OPEN_CELL, 'ЗН')
    expect(setGrounding(grounded, OPEN_CELL, 'ПЗ')).toBe(grounded)

    expect(setGrounding(state, MAIN_BREAKER, 'ЗН')).toBe(state)

    const reserveState: OperationalState = {
      ...state,
      devices: { ...state.devices, [OPEN_CELL]: { state: 'reserve', grounding: null } },
    }
    expect(setGrounding(reserveState, OPEN_CELL, 'ПЗ')).toBe(reserveState)

    expect(setGrounding(state, ATS, 'ЗН')).toBe(state)
  })

  it('заземлённый аппарат нельзя включить, пока заземление не снято', () => {
    const state = setGrounding(initialOperationalState, OPEN_CELL, 'ПЗ')
    expect(setDeviceState(state, OPEN_CELL, 'closed')).toBe(state)
    expect(setDeviceState(state, OPEN_CELL, 'unknown')).toBe(state)
    expect(toggleDeviceState(state, OPEN_CELL)).toBe(state)

    const ungrounded = setGrounding(state, OPEN_CELL, null)
    expect(ungrounded.devices[OPEN_CELL]).toEqual({ state: 'open', grounding: null })
    const closed = setDeviceState(ungrounded, OPEN_CELL, 'closed')
    expect(closed.devices[OPEN_CELL]).toEqual({ state: 'closed', grounding: null })
  })
})

describe('АВР', () => {
  it('меняет положение аппарата и признак ввода в работу', () => {
    const state = initialOperationalState
    const next = setAtsState(state, ATS, { state: 'closed', position: 'disabled' })
    expect(next.ats[ATS]).toEqual({ state: 'closed', position: 'disabled' })
    expect(setAtsState(state, 'ats:NOPE', { position: 'disabled' })).toBe(state)
  })
})

describe('заметки', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('добавляет, обрезает пробелы, отклоняет пустые и удаляет', () => {
    const state = initialOperationalState
    expect(addNote(state, '   ')).toBe(state)
    expect(addNote(state, 'заметка', 'cell:NOPE')).toBe(state)

    const withDevice = addNote(state, '  проверить Т-1  ', CLOSED_CELL)
    expect(withDevice.notes).toHaveLength(1)
    expect(withDevice.notes[0].text).toBe('проверить Т-1')
    expect(withDevice.notes[0].deviceId).toBe(CLOSED_CELL)
    expect(notesForDevice(withDevice, CLOSED_CELL)).toHaveLength(1)

    const withSchemeNote = addNote(withDevice, 'по схеме целиком')
    expect(withSchemeNote.notes).toHaveLength(2)
    expect(notesForDevice(withSchemeNote, CLOSED_CELL)).toHaveLength(1)

    const removed = removeNote(withSchemeNote, withSchemeNote.notes[0].id)
    expect(removed.notes).toHaveLength(1)
    expect(removeNote(removed, 'missing')).toBe(removed)
  })

  it('работает без crypto.randomUUID (небезопасный контекст)', () => {
    vi.stubGlobal('crypto', {})
    const next = addNote(initialOperationalState, 'без randomUUID')
    expect(next.notes[0].id).toMatch(/^id-/)
  })
})

describe('mergeOperationalState (persist)', () => {
  it('возвращает исходное состояние при другом schemeId или мусоре', () => {
    const current = initialOperationalState
    expect(mergeOperationalState(current, null)).toBe(current)
    expect(mergeOperationalState(current, 'oops')).toBe(current)
    expect(mergeOperationalState(current, { schemeId: 'OTHER' })).toBe(current)
  })

  it('мержит записи по id, сохраняет новые аппараты и поля, отбрасывает удалённые', () => {
    const current = initialOperationalState
    const saved = {
      schemeId: current.schemeId,
      updatedAt: '2026-01-01T00:00:00.000Z',
      devices: {
        [CLOSED_CELL]: { state: 'open' },
        [OPEN_CELL]: { state: 'closed', grounding: null },
        'cell:REMOVED': { state: 'closed', grounding: null },
      },
      ats: { [ATS]: { position: 'disabled' }, 'ats:REMOVED': { state: 'closed', position: 'enabled' } },
      notes: [
        { id: 'n1', text: '  по схеме  ' },
        { id: 'n2', text: 'к Т-1', deviceId: CLOSED_CELL, createdAt: '2026-01-01T00:00:00.000Z' },
        { id: 'n3', text: 'к удалённому', deviceId: 'cell:REMOVED' },
        { id: 'n4', text: '   ' },
        { id: 'n1', text: 'дубль' },
        'bad',
      ],
    }

    const merged = mergeOperationalState(current, saved)

    expect(Object.keys(merged.devices).sort()).toEqual(Object.keys(current.devices).sort())
    expect(merged.devices['cell:REMOVED']).toBeUndefined()
    // Отсутствующее в сохранённой записи поле grounding сохраняется из исходной.
    expect(merged.devices[CLOSED_CELL]).toEqual({ state: 'open', grounding: null })
    expect(merged.devices[OPEN_CELL]).toEqual({ state: 'closed', grounding: null })
    // Новые аппараты (например, mainBreaker) остаются с исходными значениями.
    expect(merged.devices[MAIN_BREAKER]).toEqual(current.devices[MAIN_BREAKER])
    expect(Object.keys(merged.ats).sort()).toEqual(Object.keys(current.ats).sort())
    expect(merged.ats[ATS]).toEqual({ state: 'open', position: 'disabled' })
    expect(merged.notes).toEqual([
      { id: 'n1', text: 'по схеме' },
      { id: 'n2', text: 'к Т-1', deviceId: CLOSED_CELL, createdAt: '2026-01-01T00:00:00.000Z' },
    ])
    expect(merged.updatedAt).toBe('2026-01-01T00:00:00.000Z')
  })

  it('чинит невалидные значения и опасную комбинацию «включён + заземлён»', () => {
    const current = initialOperationalState
    const saved = {
      schemeId: current.schemeId,
      devices: {
        [CLOSED_CELL]: { state: 'closed', grounding: 'ЗН' },
        [OPEN_CELL]: { state: 'bogus', grounding: 'XX' },
        [MAIN_BREAKER]: { state: 'closed' },
      },
      ats: { [ATS]: { state: 'bogus', position: 'bogus' } },
      notes: [],
    }
    const merged = mergeOperationalState(current, saved)
    expect(merged.devices[CLOSED_CELL]).toEqual({ state: 'open', grounding: 'ЗН' })
    expect(merged.devices[OPEN_CELL]).toEqual({
      state: current.devices[OPEN_CELL].state,
      grounding: null,
    })
    expect(merged.devices[MAIN_BREAKER]).toEqual({ state: 'closed', grounding: null })
    expect(merged.ats[ATS]).toEqual(current.ats[ATS])
  })
})
