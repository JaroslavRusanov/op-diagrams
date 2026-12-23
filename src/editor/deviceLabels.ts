import type { Device } from './model'

export const deviceLabels: Record<Device['kind'], string> = {
  busbar: 'Шина', breaker: 'Выключатель', transformer: 'Трансформатор',
  disconnector: 'Разъединитель', automaticBreaker: 'Автоматический выключатель',
  carriage: 'Выключатель на тележке', earthingSwitch: 'Заземляющий разъединитель', separator: 'Отделитель', fuse: 'Предохранитель плавкий',
  surgeArrester: 'Ограничитель перенапряжения', currentTransformer: 'Трансформатор тока',
  voltageTransformer: 'Трансформатор напряжения', lineTermination: 'Концевая муфта линии',
}
