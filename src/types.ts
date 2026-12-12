// Модель данных оперативной схемы
// Дискриминированное объединение: поле `kind` однозначно определяет тип устройства.

export type Orientation = 'horizontal' | 'vertical'
export type BreakerType = 'vacuum' | 'air' | 'sf6'

interface BaseDevice {
  id: string
  x: number
  y: number
}

/** Шина (сборные шины) */
export interface BusbarDevice extends BaseDevice {
  kind: 'busbar'
  width: number
  height: number
  orientation: Orientation
}

/** Коммутационный аппарат (разъединитель/выключатель нагрузки) */
export interface SwitchDevice extends BaseDevice {
  kind: 'switch'
  width: number
  height: number
  /** true — разомкнут, false — замкнут */
  open: boolean
}

/** Автоматический выключатель */
export interface BreakerDevice extends BaseDevice {
  kind: 'breaker'
  width: number
  height: number
  open: boolean
  breakerType: BreakerType
}

export type Device = BusbarDevice | SwitchDevice | BreakerDevice
export type DeviceKind = Device['kind']
