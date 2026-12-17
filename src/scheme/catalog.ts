// Каталог аппаратов схемы: по operationalId даёт человекочитаемое описание
// для панели выбранного аппарата и подсказок.

import { operationalId } from './operational'
import type { RuSection, Scheme, Substation, VoltageLevel } from './types'

export type DeviceKind = 'cell' | 'mainBreaker' | 'sectionBreaker' | 'feeder' | 'ats'

export interface DeviceInfo {
  id: string
  kind: DeviceKind
  title: string
  subtitle: string
  voltage: VoltageLevel
}

function addRuSection(catalog: Record<string, DeviceInfo>, section: RuSection) {
  catalog[operationalId.mainBreaker(section.id)] = {
    id: operationalId.mainBreaker(section.id),
    kind: 'mainBreaker',
    title: `${section.mainBreaker.name} · ${section.name}`,
    subtitle: `Вводной выключатель 0,4 кВ · ${section.mainBreaker.ratingA} А`,
    voltage: '0,4 кВ',
  }
  catalog[operationalId.sectionBreaker(section.id)] = {
    id: operationalId.sectionBreaker(section.id),
    kind: 'sectionBreaker',
    title: `${section.sectionBreaker.name} · ${section.name}`,
    subtitle: `Секционный выключатель 0,4 кВ · ${section.sectionBreaker.ratingA} А`,
    voltage: '0,4 кВ',
  }
  for (const feeder of section.feeders) {
    const id = operationalId.feeder(section.id, feeder.n)
    const rating = feeder.ratingA ? ` · ${feeder.ratingA} А` : ''
    catalog[id] = {
      id,
      kind: 'feeder',
      title: `${section.name} · ячейка ${feeder.n}`,
      subtitle: `${feeder.label} · ${feeder.breaker ?? 'без аппарата'}${rating}`,
      voltage: '0,4 кВ',
    }
  }
}

function addSubstationParts(
  catalog: Record<string, DeviceInfo>,
  parts: Pick<Substation, 'busbars' | 'cells10kv' | 'ruSections' | 'ats'>,
) {
  for (const cell of parts.cells10kv) {
    // Ячейки без аппарата (резерв, ТН) не переключаются.
    if (cell.device === '—') continue
    const id = operationalId.cell(cell.id)
    catalog[id] = {
      id,
      kind: 'cell',
      title: `Ячейка ${cell.number} · ${cell.name}`,
      subtitle: `${cell.device} · 10 кВ${cell.ct ? ` · ТТ ${cell.ct}` : ''}`,
      voltage: '10 кВ',
    }
  }
  for (const section of parts.ruSections) addRuSection(catalog, section)
  const busName = (id: string) => parts.busbars.find((item) => item.id === id)?.name ?? id
  for (const item of parts.ats) {
    const id = operationalId.ats(item.id)
    catalog[id] = {
      id,
      kind: 'ats',
      title: item.name.includes('АВР') ? item.name : `АВР 10 кВ · ${item.name}`,
      subtitle: `Аппарат ${item.device} · между ${busName(item.between[0])} и ${busName(item.between[1])}`,
      voltage: '10 кВ',
    }
  }
}

export function buildDeviceCatalog(scheme: Scheme): Record<string, DeviceInfo> {
  const catalog: Record<string, DeviceInfo> = {}
  addSubstationParts(catalog, scheme)
  for (const substation of scheme.substations) addSubstationParts(catalog, substation)
  return catalog
}
