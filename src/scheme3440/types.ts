// Структурированное описание однолинейной схемы 6–0,4 кВ
// РТП-3440 — ТП-3441 — ТП-3442 (origins/scheme 3440.pdf).
//
// Схема в исходнике — растровый скан, поэтому все элементы (шины, кабели,
// аппараты, подписи) описаны здесь как данные, а не как картинка.

export type Voltage = '6kV' | '0.4kV'
export type DeviceState = 'open' | 'closed'

export type DeviceKind =
  | 'breaker' // выключатель (квадрат с подвижной вставкой)
  | 'loadSwitch' // выключатель нагрузки (круг + нож)
  | 'disconnector' // разъединитель (нож с поперечинами)
  | 'groundSwitch' // заземляющий нож
  | 'transformer'
  | 'ct' // трансформатор тока
  | 'arrester' // ОПН
  | 'busSection' // секционный аппарат на шине ПС-34
  | 'sectionBreaker' // секционный выключатель 0,4 кВ (СР НН)

export type Orientation = 'vertical' | 'horizontal'

export interface SceneBox {
  id: string
  x: number
  y: number
  w: number
  h: number
  title?: string
  titleX?: number
  titleY?: number
  dashed?: boolean
}

export interface SceneBus {
  id: string
  x1: number
  y1: number
  x2: number
  y2: number
  voltage: Voltage
  label?: string
  labelX?: number
  labelY?: number
}

export interface SceneCable {
  id: string
  points: [number, number][]
  voltage: Voltage
  width?: number
  label?: string[]
  labelX?: number
  labelY?: number
  labelRotate?: number
  labelSize?: number
  labelAnchor?: 'start' | 'middle' | 'end'
  arrow?: 'end' | 'start' | 'both' | 'none'
}

export interface SceneDevice {
  id: string
  kind: DeviceKind
  x: number
  y: number
  state?: DeviceState
  voltage?: Voltage
  orientation?: Orientation
  label?: string
  sublabel?: string
  rating?: string
  labelSide?: 'left' | 'right' | 'top' | 'bottom'
  labelDx?: number
  labelDy?: number
  variant?: 'hv' | 'lv'
}

export interface SceneText {
  id: string
  x: number
  y: number
  text: string | string[]
  size?: number
  color?: string
  anchor?: 'start' | 'middle' | 'end'
  rotate?: number
  weight?: number
  bg?: boolean
  lineHeight?: number
}

export interface SceneBoundary {
  id: string
  x1: number
  y1: number
  x2: number
  y2: number
  above?: string
  below?: string
  aboveX?: number
  aboveY?: number
  belowX?: number
  belowY?: number
}

export interface SceneMark {
  id: string
  kind: 'rect' | 'circle' | 'line'
  x: number
  y: number
  w?: number
  h?: number
  r?: number
  x2?: number
  y2?: number
  stroke?: string
  fill?: string
  width?: number
}

export interface Scene {
  width: number
  height: number
  boxes: SceneBox[]
  buses: SceneBus[]
  cables: SceneCable[]
  devices: SceneDevice[]
  texts: SceneText[]
  boundaries: SceneBoundary[]
  marks: SceneMark[]
}
