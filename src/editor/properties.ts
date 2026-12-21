import type { Device } from './model'

export type DeviceProperties = {
  name: string
  normalPosition?: string
  powerKva?: string
}

export function applyDeviceProperties(device: Device, properties: DeviceProperties): Device {
  if (properties.name.length > 200) throw new Error('Наименование не должно превышать 200 символов.')
  if (device.kind === 'transformer') {
    const raw = properties.powerKva?.trim() ?? ''
    const powerKva = raw === '' ? null : Number(raw)
    if (powerKva !== null && (!Number.isFinite(powerKva) || powerKva <= 0)) {
      throw new Error('Мощность должна быть положительным числом в кВА.')
    }
    return { ...device, name: properties.name, powerKva }
  }
  if (device.kind === 'busbar') return { ...device, name: properties.name }
  const normalPosition = properties.normalPosition
  if (normalPosition !== 'open' && normalPosition !== 'closed') throw new Error('Выберите нормальное положение.')
  if (device.kind === 'carriage' && device.carriagePosition !== 'work' && normalPosition !== 'open') {
    throw new Error('Выключатель на тележке вне рабочего положения должен быть отключён.')
  }
  return { ...device, name: properties.name, normalPosition }
}
