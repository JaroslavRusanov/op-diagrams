import type { ComponentType, ReactNode } from 'react'

const purple = 'var(--symbol-primary, #6600CC)'
const grey = '#7F7F7F'

function Frame({ children }: { children: ReactNode }) {
  return <g fill="none" stroke={purple} strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter">{children}</g>
}

function Leads() {
  return <><path d="M50 4V20 M50 80V96" /></>
}

function EarthMark() {
  return <path d="M50 67V75 M36 75H64 M40 81H60 M45 87H55" />
}

function RegulatingArrow() {
  return <g stroke="#111" fill="#111"><path d="M25 72L75 22" /><path d="M75 22L63 26L71 34Z" /></g>
}

function Windings({ three = false, split = false, regulated = false }: { three?: boolean; split?: boolean; regulated?: boolean }) {
  return <Frame>
    <path d="M50 8V19" />
    <circle cx="50" cy="33" r="14" />
    {three ? <>
      <circle cx="50" cy="55" r="14" stroke={grey} />
      <circle cx="74" cy="44" r="14" stroke={grey} />
      <path d="M50 69V96 M88 44H96" stroke={grey} />
    </> : split ? <>
      <circle cx="40" cy="56" r="14" stroke={grey} />
      <circle cx="60" cy="56" r="14" stroke={grey} />
      <path d="M40 70V96 M60 70V96" stroke={grey} />
    </> : <>
      <circle cx="50" cy="55" r="14" stroke={grey} />
      <path d="M50 69V80" stroke={grey} />
    </>}
    {regulated && <RegulatingArrow />}
  </Frame>
}

function AutoTransformer({ tertiary = false, regulated = false }: { tertiary?: boolean; regulated?: boolean }) {
  return <Frame><path d="M50 4V12 Q64 18 64 34" /><circle cx="50" cy="34" r="14" />
    {tertiary ? <><circle cx="50" cy="56" r="14" stroke={grey} /><path d="M64 34H84 M50 70V96" /></> : <path d="M50 48V96" />}
    {regulated && <RegulatingArrow />}
  </Frame>
}

function Machine({ label }: { label: string }) {
  return <Frame><circle cx="50" cy="50" r="22" /><text x="50" y="58" textAnchor="middle" fill={purple} stroke="none" fontFamily="Arial" fontSize="24">{label}</text></Frame>
}

function Breaker({ open = false, carriage = false, position = 'work', indicatorColor }: { open?: boolean; carriage?: boolean; position?: 'work' | 'repair' | 'test'; indicatorColor?: string | null }) {
  return <Frame><Leads /><rect x="32" y="32" width="36" height="36" fill="white" />
    {indicatorColor !== null && (open ? <path d="M40 50H60" stroke={indicatorColor} /> : <path d="M50 40V60" stroke={indicatorColor} />)}
    <path d="M50 20V32 M50 68V80" />
    {carriage && <><path d={position === 'work' ? 'M40 27L50 17L60 27 M40 22L50 12L60 22 M40 73L50 83L60 73 M40 78L50 88L60 78' : 'M40 25L50 15L60 25 M40 31L50 21L60 31 M40 75L50 85L60 75 M40 69L50 79L60 69'} />{position === 'test' && <text x="68" y="30" fill="#111" stroke="none" fontSize="14">К</text>}</>}
  </Frame>
}

function Disconnector({ open = false, earth = false, short = false, separator = false, automatic = false, indicatorColor }: { open?: boolean; earth?: boolean; short?: boolean; separator?: boolean; automatic?: boolean; indicatorColor?: string | null }) {
  return <Frame><path d="M50 4V30 M38 30H62 M38 60H62 M50 60V67" />
    {!earth && <path d="M50 67V96" />}
    {indicatorColor !== null && (open ? <path d={short || separator ? 'M43 52L57 38' : 'M39 45H61'} stroke={indicatorColor} /> : <path d="M50 36V54" stroke={indicatorColor} />)}
    {earth && <EarthMark />}
    {short && <path d="M50 45H37L44 40V50Z" fill={purple} />}
    {separator && <path d="M50 45H65L58 40V50Z" fill={purple} />}
    {automatic && indicatorColor !== null && <rect x={open ? 47 : 50} y={open ? 45 : 43} width="6" height="6" fill="#111" stroke="none" />}
  </Frame>
}

function Coil() {
  return <path d="M50 20 C32 20 32 36 50 36 C32 36 32 52 50 52 C32 52 32 70 50 70" />
}

export function Busbar() { return <Frame><rect x="12" y="44" width="76" height="12" fill={purple} /></Frame> }
export function BusbarBranch() { return <Frame><rect x="12" y="38" width="76" height="12" fill={purple} /><rect x="45" y="50" width="10" height="23" fill={purple} /></Frame> }
export function BusbarTaps() { return <Frame><rect x="12" y="35" width="76" height="12" fill={purple} />{[28, 50, 72].map(x => <g key={x}><path d={`M${x} 47V80`} /><circle cx={x} cy="41" r="3" fill="white" stroke="none" /></g>)}</Frame> }
export function CableTermination() { return <Frame><path d="M50 8V48 M36 48H64L50 67Z M50 67V92" /></Frame> }
export function Earth() { return <Frame><path d="M50 12V67" /><EarthMark /></Frame> }
export function TwoWindingTransformer() { return <Windings /> }
export function RegulatedTwoWindingTransformer() { return <Windings regulated /> }
export function ThreeWindingTransformer() { return <Windings three /> }
export function RegulatedThreeWindingTransformer() { return <Windings three regulated /> }
export function SplitWindingTransformer() { return <Windings split /> }
export function RegulatedSplitWindingTransformer() { return <Windings split regulated /> }
export function Autotransformer() { return <AutoTransformer /> }
export function RegulatedAutotransformer() { return <AutoTransformer regulated /> }
export function TertiaryAutotransformer() { return <AutoTransformer tertiary /> }
export function BoosterTransformer() { return <Frame><circle cx="50" cy="38" r="14" /><circle cx="50" cy="60" r="14" stroke={grey} /><path d="M36 38H12 M64 38H88" /></Frame> }
export function CurrentTransformer() { return <Frame><path d="M50 4V96 M63 45H73 M63 55H73" /><circle cx="50" cy="50" r="14" /></Frame> }
export function VoltageTransformer() { return <Frame><path d="M50 4V30" /><circle cx="50" cy="41" r="11" /><circle cx="50" cy="58" r="11" stroke={grey} /></Frame> }
export function DoubleSecondaryVoltageTransformer() { return <Frame><path d="M50 4V28" /><circle cx="50" cy="39" r="11" /><circle cx="42" cy="58" r="11" stroke={grey} /><circle cx="58" cy="58" r="11" stroke={grey} /></Frame> }
export function Reactor() { return <Frame><path d="M50 4V20 A30 30 0 1 1 20 50 H50 V96" /></Frame> }
export function DoubleReactor() { return <Frame><path d="M50 4V20 A30 30 0 0 0 44 79 V50 H8 M50 20 A30 30 0 0 1 56 79 V50 H92" /></Frame> }
export function Generator() { return <Machine label="~" /> }
export function Motor() { return <Machine label="M" /> }
export function SynchronousCompensator() { return <Machine label="=" /> }
export function CapacitorBank() { return <Frame><path d="M50 25L22 75H78Z M33 55H67 M40 66H60" /></Frame> }
type IndicatorProps = { indicatorColor?: string | null }
export function BreakerClosed(props: IndicatorProps) { return <Breaker {...props} /> }
export function BreakerOpen(props: IndicatorProps) { return <Breaker open {...props} /> }
export function CarriageClosed(props: IndicatorProps) { return <Breaker carriage {...props} /> }
export function CarriageOpen(props: IndicatorProps) { return <Breaker carriage open {...props} /> }
export function CarriageRepair(props: IndicatorProps) { return <Breaker carriage open position="repair" {...props} /> }
export function CarriageTest(props: IndicatorProps) { return <Breaker carriage open position="test" {...props} /> }
export function DisconnectorClosed(props: IndicatorProps) { return <Disconnector {...props} /> }
export function DisconnectorOpen(props: IndicatorProps) { return <Disconnector open {...props} /> }
export function EarthingSwitchClosed(props: IndicatorProps) { return <Disconnector earth {...props} /> }
export function EarthingSwitchOpen(props: IndicatorProps) { return <Disconnector earth open {...props} /> }
export function ShortCircuiterOpen() { return <Disconnector earth open short /> }
export function SeparatorClosed(props: IndicatorProps) { return <Disconnector separator {...props} /> }
export function SeparatorOpen(props: IndicatorProps) { return <Disconnector separator open {...props} /> }
export function AutomaticBreakerClosed(props: IndicatorProps) { return <Disconnector automatic {...props} /> }
export function AutomaticBreakerOpen(props: IndicatorProps) { return <Disconnector automatic open {...props} /> }
export function Resistor() { return <Frame><Leads /><path d="M50 20V30 M50 70V80" /><rect x="40" y="30" width="20" height="40" /></Frame> }
export function SurgeArrester() { return <Frame><path d="M50 4V22 M50 60V96 M34 20L66 62V72" /><rect x="40" y="22" width="20" height="38" /></Frame> }
export function Arrester() { return <Frame><path d="M50 4V30 M50 70V96" /><rect x="42" y="30" width="16" height="40" /><path d="M44 34L50 45L56 34Z" fill={purple} /></Frame> }
export function SparkGap() { return <Frame><path d="M50 4V38 M50 62V96" /><path d="M44 38H56L50 48Z M44 62H56L50 52Z" fill={purple} /></Frame> }
export function Capacitor() { return <Frame><path d="M50 4V47 M32 47H68 M32 53H68 M50 53V96" /></Frame> }
export function HighFrequencyTrap() { return <Frame><path d="M50 4V20 M50 70V96" /><Coil /></Frame> }
export function ArcSuppressionReactor() { return <Frame><path d="M50 4V20" /><Coil /><path d="M50 70V75 M36 75H64 M40 81H60 M45 87H55" /></Frame> }
export function Fuse() { return <Frame><path d="M50 4V96" /><rect x="41" y="30" width="18" height="40" /></Frame> }
export function CouplingFilter() { return <Frame><rect x="28" y="30" width="44" height="40" /><text x="50" y="56" textAnchor="middle" fill="#111" stroke="none" fontFamily="Arial" fontSize="16">ФП</text></Frame> }

export const symbols: { name: string; Component: ComponentType }[] = [
  { name: 'Шина', Component: Busbar },
  { name: 'Ответвление шины', Component: BusbarBranch },
  { name: 'Отпайки от шин', Component: BusbarTaps },
  { name: 'Концевая муфта кабельной ЛЭП', Component: CableTermination },
  { name: 'Заземление', Component: Earth },
  { name: 'Трансформатор двухобмоточный', Component: TwoWindingTransformer },
  { name: 'Трансформатор двухобмоточный с регулированием', Component: RegulatedTwoWindingTransformer },
  { name: 'Трансформатор трёхобмоточный', Component: ThreeWindingTransformer },
  { name: 'Трансформатор трёхобмоточный с регулированием', Component: RegulatedThreeWindingTransformer },
  { name: 'Трансформатор с расщеплённой вторичной обмоткой', Component: SplitWindingTransformer },
  { name: 'Трансформатор с расщеплённой обмоткой и регулированием', Component: RegulatedSplitWindingTransformer },
  { name: 'Автотрансформатор', Component: Autotransformer },
  { name: 'Автотрансформатор с регулированием', Component: RegulatedAutotransformer },
  { name: 'Автотрансформатор с третичной обмоткой', Component: TertiaryAutotransformer },
  { name: 'Вольтодобавочный трансформатор', Component: BoosterTransformer },
  { name: 'Трансформатор тока', Component: CurrentTransformer },
  { name: 'Трансформатор напряжения', Component: VoltageTransformer },
  { name: 'Трансформатор напряжения с двумя вторичными обмотками', Component: DoubleSecondaryVoltageTransformer },
  { name: 'Реактор', Component: Reactor },
  { name: 'Сдвоенный реактор', Component: DoubleReactor },
  { name: 'Генератор', Component: Generator },
  { name: 'Двигатель', Component: Motor },
  { name: 'Синхронный компенсатор', Component: SynchronousCompensator },
  { name: 'Батарея статических конденсаторов', Component: CapacitorBank },
  { name: 'Выключатель включён', Component: BreakerClosed },
  { name: 'Выключатель отключён', Component: BreakerOpen },
  { name: 'Тележка в рабочем положении, выключатель включён', Component: CarriageClosed },
  { name: 'Тележка в рабочем положении, выключатель отключён', Component: CarriageOpen },
  { name: 'Тележка в ремонтном положении', Component: CarriageRepair },
  { name: 'Тележка в контрольном положении', Component: CarriageTest },
  { name: 'Разъединитель включён', Component: DisconnectorClosed },
  { name: 'Разъединитель отключён', Component: DisconnectorOpen },
  { name: 'Заземляющий разъединитель включён', Component: EarthingSwitchClosed },
  { name: 'Заземляющий разъединитель отключён', Component: EarthingSwitchOpen },
  { name: 'Короткозамыкатель отключён', Component: ShortCircuiterOpen },
  { name: 'Отделитель включён', Component: SeparatorClosed },
  { name: 'Отделитель отключён', Component: SeparatorOpen },
  { name: 'Автоматический выключатель включён', Component: AutomaticBreakerClosed },
  { name: 'Автоматический выключатель отключён', Component: AutomaticBreakerOpen },
  { name: 'Резистор', Component: Resistor },
  { name: 'Ограничитель перенапряжения', Component: SurgeArrester },
  { name: 'Разрядник', Component: Arrester },
  { name: 'Искровой промежуток', Component: SparkGap },
  { name: 'Конденсатор', Component: Capacitor },
  { name: 'Высокочастотный заградитель ЛЭП', Component: HighFrequencyTrap },
  { name: 'Дугогасящий реактор', Component: ArcSuppressionReactor },
  { name: 'Предохранитель плавкий', Component: Fuse },
  { name: 'Фильтр присоединения', Component: CouplingFilter },
]
