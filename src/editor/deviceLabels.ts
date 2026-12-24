import type { Device } from './model'

export const deviceLabels: Record<Device['kind'], `devices.${Device['kind']}`> = {
  busbar: 'devices.busbar', breaker: 'devices.breaker', transformer: 'devices.transformer',
  disconnector: 'devices.disconnector', automaticBreaker: 'devices.automaticBreaker',
  carriage: 'devices.carriage', earthingSwitch: 'devices.earthingSwitch',
  separator: 'devices.separator', fuse: 'devices.fuse',
  surgeArrester: 'devices.surgeArrester', currentTransformer: 'devices.currentTransformer',
  voltageTransformer: 'devices.voltageTransformer', lineTermination: 'devices.lineTermination',
}
