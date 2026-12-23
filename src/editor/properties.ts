import { isSwitch, portVoltage, withTransformerVoltages, type Device, type Document } from './model'
import { isVoltage } from './voltage'

export type DeviceProperties = {
  name: string
  normalPosition?: string
  powerKva?: string
  voltageKv?: string
  secondaryVoltageKv?: string
  lineType?: string
}

export function applyDeviceProperties(device: Device, properties: DeviceProperties): Device {
  if (properties.name.length > 200) throw new Error('Наименование не должно превышать 200 символов.')
  if (device.kind === 'transformer') {
    const raw = properties.powerKva?.trim() ?? ''
    const powerKva = raw === '' ? null : Number(raw)
    if (powerKva !== null && (!Number.isFinite(powerKva) || powerKva <= 0)) {
      throw new Error('Мощность должна быть положительным числом в кВА.')
    }
    const voltageKv = properties.voltageKv === undefined ? device.voltageKv : Number(properties.voltageKv)
    const secondaryVoltageKv = properties.secondaryVoltageKv === undefined ? device.secondaryVoltageKv : Number(properties.secondaryVoltageKv)
    if (!isVoltage(voltageKv) || (secondaryVoltageKv !== undefined && !isVoltage(secondaryVoltageKv))) {
      throw new Error('Выберите допустимые классы напряжения обмоток.')
    }
    return { ...device, name: properties.name, powerKva, voltageKv,
      ...(secondaryVoltageKv === undefined ? {} : { secondaryVoltageKv }) }
  }
  if (device.kind === 'busbar') return { ...device, name: properties.name }
  if (device.kind === 'lineTermination') {
    if (properties.lineType !== 'cable' && properties.lineType !== 'overhead') throw new Error('Выберите тип линии.')
    return { ...device, name: properties.name, lineType: properties.lineType }
  }
  if (!isSwitch(device)) return { ...device, name: properties.name }
  const normalPosition = properties.normalPosition
  if (normalPosition !== 'open' && normalPosition !== 'closed') throw new Error('Выберите нормальное положение.')
  if (device.kind === 'carriage' && device.carriagePosition !== 'work' && normalPosition !== 'open') {
    throw new Error('Выключатель на тележке вне рабочего положения должен быть отключён.')
  }
  return { ...device, name: properties.name, normalPosition }
}

export function updateDeviceProperties(doc: Document, device: Device): Document {
  const updated = { ...doc, devices: doc.devices.map(item => item.id === device.id ? device : item) }
  const next = device.kind === 'transformer' ? withTransformerVoltages(updated) : updated
  if (next.connections.some(connection =>
    (connection.from.deviceId === device.id || connection.to.deviceId === device.id) &&
    portVoltage(next, connection.from) !== portVoltage(next, connection.to))) {
    throw new Error('Нельзя изменить напряжение: отключите несовместимые линии от обмотки.')
  }
  return next
}
