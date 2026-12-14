// Типы структурированной модели однолинейной схемы 10–0,4 кВ РТП-3100.
// Источник: origins/Scheme 3100-3106.pdf (извлечение PyMuPDF + ручная структуризация).
//
// Иерархия: корень схемы — РТП-3100 (его шины/ячейки/трансформаторы/секции РУ
// лежат на верхнем уровне), дочерние подстанции ТП-3101…3106 — в `substations`.

export type VoltageLevel = '10 кВ' | '0,4 кВ'

/** Состояние коммутационного аппарата на оперативной схеме. */
export type DeviceState = 'open' | 'closed' | 'reserve' | 'unknown'

/** Назначение ячейки 10 кВ. */
export type CellKind =
  | 'incomer'
  | 'section'
  | 'transformerCell'
  | 'feeder'
  | 'voltageTransformer'

export interface SchemeMeta {
  title: string
  object: string
  organization: string
  sourceFile: string
  sourcePages: number
  voltageLevels: VoltageLevel[]
  extraction: {
    method: string
    fidelity: string
    extractedAt: string
  }
}

export interface SupplyInput {
  id: string
  name: string
  source: string
  cable: string
  lengthM: number
}

export interface Busbar {
  id: string
  name: string
  voltage: VoltageLevel
  ratingA?: number
}

export interface Ats {
  id: string
  name: string
  between: [string, string]
  device: string
  state: DeviceState
}

export interface Cell10kv {
  id: string
  name: string
  busbar: string
  kind: CellKind
  device: string
  state: DeviceState
}

export interface Transformer {
  id: string
  name: string
  model: string
  powerKva: number
  voltage: string
  fromBusbar: string
  toBusbar: string
}

export interface Feeder {
  id: string
  label: string
  breaker: string
  ratingA: number
  cable?: string
  destination?: string
  state: DeviceState
}

export interface RuSection {
  id: string
  name: string
  busbar: string
  mainBreaker: { name: string; ratingA: number }
  ct: string
  sectionBreaker: string
  feeders: Feeder[]
}

export interface Substation {
  id: string
  name: string
  kind: 'ТП'
  voltageIn: VoltageLevel
  voltageOut: VoltageLevel
  busbars: Busbar[]
  ats: Ats[]
  cells10kv: Cell10kv[]
  transformers: Transformer[]
  ruSections: RuSection[]
}

export interface Scheme {
  schemaVersion: string
  meta: SchemeMeta
  supplyInputs: SupplyInput[]
  /** Шины РТП-3100 */
  busbars: Busbar[]
  /** АВР РТП-3100 */
  ats: Ats[]
  /** Ячейки 10 кВ РТП-3100 */
  cells10kv: Cell10kv[]
  /** Трансформаторы РТП-3100 */
  transformers: Transformer[]
  /** Секции РУ 0,4 кВ РТП-3100 */
  ruSections: RuSection[]
  /** Дочерние ТП-3101…3106 */
  substations: Substation[]
}
