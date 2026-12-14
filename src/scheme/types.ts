// Типы структурированной модели однолинейной схемы 10–0,4 кВ РТП-3100.
// Источник: origins/Scheme 3100-3106.pdf (извлечение PyMuPDF + ручная структуризация).
//
// Иерархия: корень схемы — РТП-3100 (его шины/ячейки/трансформаторы/секции РУ
// лежат на верхнем уровне), дочерние подстанции ТП-3101…3106 — в `substations`.
//
// Состояние аппарата взято с оперативной схемы по цвету: красный — включён,
// зелёный — отключён.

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

/** Роль ячейки 0,4 кВ. */
export type FeederRole = 'reserve' | 'feeder' | 'avr'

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
  /** Условные обозначения состояний аппаратов. */
  legend: {
    red: string
    green: string
  }
}

export interface SupplyInput {
  id: string
  name: string
  source: string
  cable: string
  lengthM: number | null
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
  /** Кабель, соединяющий секции (нормально отключён). */
  cable?: string
}

export interface Cell10kv {
  id: string
  /** Номер ячейки в РУ 10 кВ. */
  number: number
  name: string
  busbar: string
  kind: CellKind
  device: string
  state: DeviceState
  /** Горизонтальная координата на исходной схеме, pt. */
  x: number | null
  ct: string | null
  cable: string | null
  lengthM: number | null
}

export interface Transformer {
  id: string
  name: string
  model: string
  powerKva: number
  voltage: string
  fromBusbar: string
  toBusbar: string
  /** Ячейка 10 кВ, из которой питается трансформатор. */
  cellId: string
  /** Автоматический выключатель на стороне 0,4 кВ. */
  lvBreaker: {
    ratingA: number
    ct: string
  }
  /** Кабель от трансформатора до шин 0,4 кВ (для ТП). */
  lvCable?: string
}

export interface Feeder {
  /** Номер ячейки в секции РУ 0,4 кВ. */
  n: number
  /** Горизонтальная координата на исходной схеме, pt. */
  x: number
  role: FeederRole
  /** Подпись потребителя (адрес/назначение) или «резерв». */
  label: string
  breaker: string | null
  ratingA: number | null
  cable: string | null
  lengthM: number | null
  destination: string | null
  state: DeviceState
}

export interface SectionBreaker {
  name: string
  ratingA: number
  state: DeviceState
  /** Горизонтальная координата на исходной схеме, pt. */
  x: number
}

export interface RuSection {
  id: string
  name: string
  busbar: string
  mainBreaker: { name: string; ratingA: number }
  ct: string
  /** Секционный выключатель 0,4 кВ (СР НН). */
  sectionBreaker: SectionBreaker
  /** Координата начала секции на исходной схеме, pt. */
  x: number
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
