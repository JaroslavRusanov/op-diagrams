import raw from './scheme-3100-3106.json'
import type { RuSection, Scheme, Substation } from './types'
import { deriveOperationalState } from './operational'

export type * from './types'
export * from './operational'
export * from './catalog'

const source = raw as unknown as Scheme

/**
 * Начальное оперативное состояние: положения аппаратов, записанные в исходном
 * документе. Снимается со структуры до её очистки.
 */
export const initialOperationalState = deriveOperationalState(source, 'RTP-3100')

/** Убирает унаследованное поле state: структура не хранит оперативное состояние. */
function withoutState<T extends object>(value: T): T {
  const { state: _state, ...rest } = value as T & { state?: unknown }
  return rest as T
}

function withoutSectionState(section: RuSection): RuSection {
  return {
    ...section,
    sectionBreaker: withoutState(section.sectionBreaker),
    feeders: section.feeders.map(withoutState),
  }
}

function withoutSubstationState(substation: Substation): Substation {
  return {
    ...substation,
    ats: substation.ats.map(withoutState),
    cells10kv: substation.cells10kv.map(withoutState),
    ruSections: substation.ruSections.map(withoutSectionState),
  }
}

/**
 * Типизированная структура схемы РТП-3100 (извлечена из PDF).
 * Содержит только описание состава и связей — без положений аппаратов.
 */
export const scheme: Scheme = {
  ...source,
  ats: source.ats.map(withoutState),
  cells10kv: source.cells10kv.map(withoutState),
  ruSections: source.ruSections.map(withoutSectionState),
  substations: source.substations.map(withoutSubstationState),
}

export default scheme
