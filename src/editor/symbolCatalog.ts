import type { ComponentType } from 'react'
import * as S from './Symbols'

export const symbols = [
  { nameKey: 'symbols.busbar', Component: S.Busbar },
  { nameKey: 'symbols.busbarBranch', Component: S.BusbarBranch },
  { nameKey: 'symbols.busbarTaps', Component: S.BusbarTaps },
  { nameKey: 'symbols.cableTermination', Component: S.CableTermination },
  { nameKey: 'symbols.earth', Component: S.Earth },
  { nameKey: 'symbols.twoWindingTransformer', Component: S.TwoWindingTransformer },
  { nameKey: 'symbols.regulatedTwoWindingTransformer', Component: S.RegulatedTwoWindingTransformer },
  { nameKey: 'symbols.threeWindingTransformer', Component: S.ThreeWindingTransformer },
  { nameKey: 'symbols.regulatedThreeWindingTransformer', Component: S.RegulatedThreeWindingTransformer },
  { nameKey: 'symbols.splitWindingTransformer', Component: S.SplitWindingTransformer },
  { nameKey: 'symbols.regulatedSplitWindingTransformer', Component: S.RegulatedSplitWindingTransformer },
  { nameKey: 'symbols.autotransformer', Component: S.Autotransformer },
  { nameKey: 'symbols.regulatedAutotransformer', Component: S.RegulatedAutotransformer },
  { nameKey: 'symbols.tertiaryAutotransformer', Component: S.TertiaryAutotransformer },
  { nameKey: 'symbols.boosterTransformer', Component: S.BoosterTransformer },
  { nameKey: 'symbols.currentTransformer', Component: S.CurrentTransformer },
  { nameKey: 'symbols.voltageTransformer', Component: S.VoltageTransformer },
  { nameKey: 'symbols.doubleSecondaryVoltageTransformer', Component: S.DoubleSecondaryVoltageTransformer },
  { nameKey: 'symbols.reactor', Component: S.Reactor },
  { nameKey: 'symbols.doubleReactor', Component: S.DoubleReactor },
  { nameKey: 'symbols.generator', Component: S.Generator },
  { nameKey: 'symbols.motor', Component: S.Motor },
  { nameKey: 'symbols.synchronousCompensator', Component: S.SynchronousCompensator },
  { nameKey: 'symbols.capacitorBank', Component: S.CapacitorBank },
  { nameKey: 'symbols.breakerClosed', Component: S.BreakerClosed },
  { nameKey: 'symbols.breakerOpen', Component: S.BreakerOpen },
  { nameKey: 'symbols.carriageClosed', Component: S.CarriageClosed },
  { nameKey: 'symbols.carriageOpen', Component: S.CarriageOpen },
  { nameKey: 'symbols.carriageRepair', Component: S.CarriageRepair },
  { nameKey: 'symbols.carriageTest', Component: S.CarriageTest },
  { nameKey: 'symbols.disconnectorClosed', Component: S.DisconnectorClosed },
  { nameKey: 'symbols.disconnectorOpen', Component: S.DisconnectorOpen },
  { nameKey: 'symbols.earthingSwitchClosed', Component: S.EarthingSwitchClosed },
  { nameKey: 'symbols.earthingSwitchOpen', Component: S.EarthingSwitchOpen },
  { nameKey: 'symbols.shortCircuiterOpen', Component: S.ShortCircuiterOpen },
  { nameKey: 'symbols.separatorClosed', Component: S.SeparatorClosed },
  { nameKey: 'symbols.separatorOpen', Component: S.SeparatorOpen },
  { nameKey: 'symbols.automaticBreakerClosed', Component: S.AutomaticBreakerClosed },
  { nameKey: 'symbols.automaticBreakerOpen', Component: S.AutomaticBreakerOpen },
  { nameKey: 'symbols.resistor', Component: S.Resistor },
  { nameKey: 'symbols.surgeArrester', Component: S.SurgeArrester },
  { nameKey: 'symbols.arrester', Component: S.Arrester },
  { nameKey: 'symbols.sparkGap', Component: S.SparkGap },
  { nameKey: 'symbols.capacitor', Component: S.Capacitor },
  { nameKey: 'symbols.highFrequencyTrap', Component: S.HighFrequencyTrap },
  { nameKey: 'symbols.arcSuppressionReactor', Component: S.ArcSuppressionReactor },
  { nameKey: 'symbols.fuse', Component: S.Fuse },
  { nameKey: 'symbols.couplingFilter', Component: S.CouplingFilter },
] as const satisfies readonly { nameKey: string; Component: ComponentType }[]

export type SymbolKey = typeof symbols[number]['nameKey']

export function getSymbol(key: SymbolKey) {
  const symbol = symbols.find(item => item.nameKey === key)
  if (!symbol) throw new Error(`Unknown symbol: ${key}`)
  return symbol
}
