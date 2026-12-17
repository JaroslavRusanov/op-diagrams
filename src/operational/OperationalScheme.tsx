// Оперативная схема РТП-3100: SVG строится из структуры (`scheme`) и
// оперативного состояния (`operational`) в сторе.
//
// Взаимодействие:
// - одиночный клик — выбрать аппарат (для панели справа), доступно всем ролям;
// - двойной клик (или Space с клавиатуры) — переключить положение аппарата,
//   если роль имеет право `toggleDevice`;
// - цвет линий/УГО — по классу напряжения (ГОСТ Р 56303-2014):
//   10 кВ — фиолетовый #6600CC, 0,4 кВ — серый #7F7F7F;
// - положение аппарата — ориентацией ножа: вертикальный нож — включён,
//   горизонтальный — отключён.

import { useMemo } from 'react'
import {
  buildDeviceCatalog,
  nextDeviceState,
  operationalId,
  type Cell10kv,
  type DeviceState,
  type GroundingKind,
  type RuSection,
} from '../scheme'
import { useAppStore, useCan, useOperational } from '../store'

const C10 = '#6600CC' // 10 кВ — фиолетовый (ГОСТ Р 56303-2014, табл. 1)
const C04 = '#7F7F7F' // ниже 3 кВ — серый
const INK = '#111111'
const FONT = 'Arial, Helvetica, sans-serif'
const LINE = 3.2

const VB_W = 2240
const VB_H = 1000
const S1_Y = 112
const S2_Y = 160
const RU_BUS_Y = 560
const CELL_BREAKER_Y = 235
const TRANSFORMER_TOP_Y = 362
const TRANSFORMER_BOTTOM_Y = 422
const TRANSFORMER_R = 30
const MAIN_BREAKER_Y = 485
const FEEDER_BREAKER_Y = 622

/** Колонки РУ 0,4 кВ (слева направо РУ1…РУ4), к ним привязаны трансформаторы. */
const RU_COLUMN_X: Record<string, number> = {
  'RTP.0.4.RU1': 360,
  'RTP.0.4.RU2': 880,
  'RTP.0.4.RU3': 1400,
  'RTP.0.4.RU4': 1950,
}

/** Горизонтальные позиции ячеек 10 кВ, кроме трансформаторных (те по колонке РУ). */
const CELL_X: Record<string, number> = {
  'RTP.C08': 80,
  'RTP.C06': 170,
  'RTP.C05': 250,
  'RTP.C04': 575,
  'RTP.C02': 660,
  'RTP.C01': 740,
  'RTP.C09': 1630,
  'RTP.C14': 820,
  'RTP.C15': 1090,
  'RTP.C17': 1170,
  'RTP.C10': 1250,
  'RTP.C18': 1330,
  'RTP.C13': 1680,
  'RTP.C11': 2170,
}

const BUS_LABELS: Record<string, string> = {
  'RTP.10.S1': '1с.ш. 10 кВ',
  'RTP.10.S2': '2с.ш. 10 кВ',
}

function shortLabel(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function formatPower(powerKva: number): string {
  return `${(powerKva / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} МВА`
}

function GroundingMark({ x, y, kind }: { x: number; y: number; kind: GroundingKind }) {
  return (
    <g pointerEvents="none">
      <line x1={x} y1={y - 4} x2={x} y2={y + 10} stroke={INK} strokeWidth={2.4} />
      <line x1={x - 8} y1={y + 10} x2={x + 8} y2={y + 10} stroke={INK} strokeWidth={2.4} />
      <line x1={x - 5} y1={y + 14} x2={x + 5} y2={y + 14} stroke={INK} strokeWidth={2.4} />
      <line x1={x - 2} y1={y + 18} x2={x + 2} y2={y + 18} stroke={INK} strokeWidth={2.4} />
      <text x={x} y={y - 8} textAnchor="middle" fontFamily={FONT} fontSize={12} fontWeight={700} fill="#b91c1c">
        {kind}
      </text>
    </g>
  )
}

interface SwitchProps {
  id: string
  x: number
  y: number
  size?: number
  color: string
  state: DeviceState
  grounding: GroundingKind | null
  noteCount: number
  selected: boolean
  interactive: boolean
  label: string
  onSelect: (id: string) => void
  onToggle: (id: string) => void
}

const STATE_WORDS: Record<DeviceState, string> = {
  closed: 'включён',
  open: 'отключён',
  reserve: 'резерв',
  unknown: 'положение не задано',
}

/** Коммутационный аппарат: квадрат с ножом; клик — выбор, двойной клик — переключение. */
function SwitchDevice({
  id,
  x,
  y,
  size = 36,
  color,
  state,
  grounding,
  noteCount,
  selected,
  interactive,
  label,
  onSelect,
  onToggle,
}: SwitchProps) {
  const half = size / 2
  const closed = state === 'closed'
  const unknown = state === 'unknown'
  const muted = state === 'reserve'
  const inner = half * 0.55
  const hit = Math.max(size + 22, 52)

  return (
    <g
      className={`scheme-device${selected ? ' selected' : ''}${interactive ? ' interactive' : ''}`}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `${label}: ${STATE_WORDS[state]}` : undefined}
      opacity={muted ? 0.55 : unknown ? 0.8 : 1}
      onClick={(event) => {
        event.stopPropagation()
        onSelect(id)
      }}
      onDoubleClick={(event) => {
        event.stopPropagation()
        if (interactive) onToggle(id)
      }}
      onKeyDown={(event) => {
        if (!interactive) return
        if (event.key === 'Enter') {
          event.preventDefault()
          onSelect(id)
        } else if (event.key === ' ') {
          event.preventDefault()
          onToggle(id)
        }
      }}
    >
      <title>
        {label}
        {interactive ? ' — двойной клик переключает положение' : ''}
      </title>
      <rect
        x={x - hit / 2}
        y={y - hit / 2}
        width={hit}
        height={hit}
        fill="transparent"
        pointerEvents="all"
      />
      {selected && (
        <rect
          x={x - hit / 2}
          y={y - hit / 2}
          width={hit}
          height={hit}
          rx={8}
          fill="none"
          stroke="#2563eb"
          strokeWidth={2.5}
          strokeDasharray="5 3"
          pointerEvents="none"
        />
      )}
      <rect
        className="focus-ring"
        x={x - hit / 2}
        y={y - hit / 2}
        width={hit}
        height={hit}
        rx={8}
        fill="none"
        stroke="#2563eb"
        strokeWidth={2.5}
        pointerEvents="none"
      />
      <rect
        x={x - half}
        y={y - half}
        width={size}
        height={size}
        fill="#ffffff"
        stroke={color}
        strokeWidth={LINE}
        strokeDasharray={unknown ? '4 3' : undefined}
      />
      {closed ? (
        <line x1={x} y1={y - inner} x2={x} y2={y + inner} stroke={color} strokeWidth={LINE} />
      ) : (
        <line x1={x - inner} y1={y} x2={x + inner} y2={y} stroke={color} strokeWidth={LINE} />
      )}
      {grounding && <GroundingMark x={x - half - 14} y={y} kind={grounding} />}
      {noteCount > 0 && (
        <g pointerEvents="none">
          <circle cx={x - half} cy={y - half} r={8} fill="#f59e0b" />
          <text
            x={x - half}
            y={y - half + 4}
            textAnchor="middle"
            fontFamily={FONT}
            fontSize={11}
            fontWeight={700}
            fill="#ffffff"
          >
            {noteCount}
          </text>
        </g>
      )}
    </g>
  )
}

interface Props {
  selectedId: string | null
  onSelect: (id: string) => void
}

export default function OperationalScheme({ selectedId, onSelect }: Props) {
  const scheme = useAppStore((state) => state.scheme)
  const operational = useOperational()
  const canToggle = useCan('toggleDevice')
  const toggleDevice = useAppStore((state) => state.toggleDevice)
  const setAtsState = useAppStore((state) => state.setAtsState)

  const catalog = useMemo(() => buildDeviceCatalog(scheme), [scheme])

  const toggle = (id: string) => {
    if (!canToggle) return
    if (id.startsWith('ats:')) {
      const current = operational.ats[id]?.state ?? 'unknown'
      setAtsState(id, { state: nextDeviceState(current) })
    } else {
      toggleDevice(id)
    }
  }

  const deviceState = (id: string): DeviceState => operational.devices[id]?.state ?? 'unknown'
  const groundingOf = (id: string): GroundingKind | null =>
    operational.devices[id]?.grounding ?? null
  const noteCount = (id: string) => operational.notes.filter((note) => note.deviceId === id).length
  const labelOf = (id: string) => catalog[id]?.title ?? id

  const transformerByCell = new Map(scheme.transformers.map((item) => [item.cellId, item]))
  const columnOf = (busbarId: string) => RU_COLUMN_X[busbarId] ?? 360

  const cellX = (cell: Cell10kv) => {
    const transformer = transformerByCell.get(cell.id)
    if (transformer) return columnOf(transformer.toBusbar)
    return CELL_X[cell.id] ?? 0
  }

  const sectionX = (section: RuSection) => {
    const transformer = scheme.transformers.find((item) => item.toBusbar === section.busbar)
    return transformer ? columnOf(transformer.toBusbar) : columnOf(section.busbar)
  }

  const switchProps = (id: string, x: number, y: number, color: string, size = 30) => ({
    id,
    x,
    y,
    size,
    color,
    state: deviceState(id),
    grounding: groundingOf(id),
    noteCount: noteCount(id),
    selected: selectedId === id,
    interactive: canToggle,
    label: labelOf(id),
    onSelect,
    onToggle: toggle,
  })

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      className="operational-svg"
      role={canToggle ? 'group' : 'img'}
      aria-label="Оперативная схема РТП-3100: шины 10 кВ, ячейки, трансформаторы, РУ 0,4 кВ"
      onClick={() => onSelect('')}
    >
      <rect x={0} y={0} width={VB_W} height={VB_H} fill="#ffffff" />
      <rect x={16} y={16} width={VB_W - 32} height={VB_H - 32} rx={6} fill="none" stroke="#e2e8f0" />

      <text
        x={VB_W / 2}
        y={40}
        textAnchor="middle"
        fontFamily={FONT}
        fontSize={26}
        fontWeight={700}
        fill={INK}
      >
        Оперативная схема РТП-3100 · 10/0,4 кВ
      </text>

      {/* Шины 10 кВ */}
      <rect x={40} y={S1_Y - 5} width={VB_W - 80} height={10} rx={2} fill={C10} />
      <rect x={40} y={S2_Y - 5} width={VB_W - 80} height={10} rx={2} fill={C10} />
      <text x={46} y={S1_Y - 14} fontFamily={FONT} fontSize={20} fontWeight={700} fill={INK}>
        {BUS_LABELS['RTP.10.S1'] ?? '1с.ш. 10 кВ'}
      </text>
      <text x={46} y={S2_Y - 14} fontFamily={FONT} fontSize={20} fontWeight={700} fill={INK}>
        {BUS_LABELS['RTP.10.S2'] ?? '2с.ш. 10 кВ'}
      </text>

      {/* Ячейки 10 кВ */}
      {scheme.cells10kv.map((cell) => {
        const x = cellX(cell)
        const yBus = cell.busbar === 'RTP.10.S2' ? S2_Y : S1_Y
        const id = operationalId.cell(cell.id)
        const transformer = transformerByCell.get(cell.id)
        const isTransformer = Boolean(transformer)
        const isIncomer = cell.kind === 'incomer'
        const hasDevice = cell.device !== '—'

        if (isIncomer) {
          const alignEnd = x > VB_W - 300
          return (
            <g key={cell.id}>
              <line x1={x} y1={28} x2={x} y2={yBus} stroke={C10} strokeWidth={LINE} />
              {hasDevice && <SwitchDevice {...switchProps(id, x, 70, C10)} />}
              <text
                x={alignEnd ? x - 20 : x + 20}
                y={58}
                textAnchor={alignEnd ? 'end' : 'start'}
                fontFamily={FONT}
                fontSize={20}
                fontWeight={700}
                fill={INK}
              >
                {cell.number} · {shortLabel(cell.name, 16)}
              </text>
              <text
                x={alignEnd ? x - 20 : x + 20}
                y={76}
                textAnchor={alignEnd ? 'end' : 'start'}
                fontFamily={FONT}
                fontSize={16}
                fill="#4b5563"
              >
                {cell.device} · ввод 10 кВ
              </text>
            </g>
          )
        }

        const endY = isTransformer ? TRANSFORMER_TOP_Y - TRANSFORMER_R : 320
        return (
          <g key={cell.id}>
            <line x1={x} y1={yBus + 5} x2={x} y2={endY} stroke={C10} strokeWidth={LINE} />
            {hasDevice && <SwitchDevice {...switchProps(id, x, CELL_BREAKER_Y, C10)} />}
            {isTransformer ? (
              <>
                <text
                  x={x + 24}
                  y={CELL_BREAKER_Y - 6}
                  fontFamily={FONT}
                  fontSize={20}
                  fontWeight={700}
                  fill={INK}
                >
                  {cell.number} · {cell.name}
                </text>
                <text
                  x={x + 24}
                  y={CELL_BREAKER_Y + 12}
                  fontFamily={FONT}
                  fontSize={15}
                  fill="#4b5563"
                >
                  10 кВ · {cell.device}
                </text>
              </>
            ) : (
              <text
                x={x + 8}
                y={326}
                transform={`rotate(-90 ${x + 8} 326)`}
                textAnchor="end"
                fontFamily={FONT}
                fontSize={19}
                fill={INK}
                opacity={hasDevice ? 1 : 0.6}
              >
                {cell.number} · {shortLabel(cell.name, 18)}
              </text>
            )}
          </g>
        )
      })}

      {/* АВР 10 кВ между секциями шин */}
      {scheme.ats.map((item) => {
        const id = operationalId.ats(item.id)
        const x = 1130
        const y = (S1_Y + S2_Y) / 2
        return (
          <g key={item.id}>
            <line x1={x} y1={S1_Y} x2={x} y2={S2_Y} stroke={C10} strokeWidth={LINE} />
            <SwitchDevice
              {...switchProps(id, x, y, C10, 28)}
              state={operational.ats[id]?.state ?? 'unknown'}
            />
            <text
              x={x - 22}
              y={y - 2}
              textAnchor="end"
              fontFamily={FONT}
              fontSize={18}
              fontWeight={700}
              fill={INK}
            >
              {item.name.includes('АВР') ? item.name : `АВР 10 кВ · ${item.name}`}
            </text>
            <text
              x={x - 22}
              y={y + 15}
              textAnchor="end"
              fontFamily={FONT}
              fontSize={14}
              fill="#4b5563"
            >
              {item.device}
            </text>
          </g>
        )
      })}

      {/* Трансформаторы и связи к шинам 0,4 кВ */}
      {scheme.transformers.map((item) => {
        const x = columnOf(item.toBusbar)
        return (
          <g key={item.id}>
            <line
              x1={x}
              y1={TRANSFORMER_BOTTOM_Y + TRANSFORMER_R}
              x2={x}
              y2={RU_BUS_Y}
              stroke={C04}
              strokeWidth={LINE}
            />
            <circle
              cx={x}
              cy={TRANSFORMER_TOP_Y}
              r={TRANSFORMER_R}
              fill="none"
              stroke={C10}
              strokeWidth={LINE}
            />
            <circle
              cx={x}
              cy={TRANSFORMER_BOTTOM_Y}
              r={TRANSFORMER_R}
              fill="none"
              stroke={C04}
              strokeWidth={LINE}
            />
            <text x={x + 40} y={TRANSFORMER_TOP_Y + 4} fontFamily={FONT} fontSize={19} fontWeight={700} fill={INK}>
              {item.name} · {formatPower(item.powerKva)}
            </text>
            <text x={x + 40} y={TRANSFORMER_TOP_Y + 23} fontFamily={FONT} fontSize={14} fill="#4b5563">
              {item.model}
            </text>
          </g>
        )
      })}

      {/* РУ 0,4 кВ: шина, вводной АВ, секционный выключатель, фидеры */}
      {scheme.ruSections.map((section) => {
        const cx = sectionX(section)
        const busFrom = cx - 196
        const busTo = cx + 196
        const mainId = operationalId.mainBreaker(section.id)
        const feedersX = section.feeders.map((_, index) => cx - 176 + index * 44)

        return (
          <g key={section.id}>
            <rect x={busFrom} y={RU_BUS_Y - 4} width={busTo - busFrom} height={8} rx={2} fill={C04} />
            <text x={busFrom} y={RU_BUS_Y - 18} fontFamily={FONT} fontSize={21} fontWeight={700} fill={INK}>
              {section.name}
            </text>
            <text x={busTo} y={RU_BUS_Y - 18} textAnchor="end" fontFamily={FONT} fontSize={15} fill="#4b5563">
              {section.mainBreaker.ratingA} А
            </text>

            <SwitchDevice {...switchProps(mainId, cx, MAIN_BREAKER_Y, C04, 32)} />
            <text
              x={cx + 24}
              y={MAIN_BREAKER_Y + 5}
              fontFamily={FONT}
              fontSize={17}
              fill={INK}
            >
              {section.mainBreaker.name}
            </text>

            {section.feeders.map((feeder, index) => {
              const fx = feedersX[index]
              const fid = operationalId.feeder(section.id, feeder.n)
              const label = `${feeder.n} · ${shortLabel(feeder.label, 28)}`
              return (
                <g key={feeder.n}>
                  <line
                    x1={fx}
                    y1={RU_BUS_Y + 4}
                    x2={fx}
                    y2={686}
                    stroke={C04}
                    strokeWidth={LINE}
                  />
                  <SwitchDevice {...switchProps(fid, fx, FEEDER_BREAKER_Y, C04, 32)} />
                  <text
                    x={fx + 7}
                    y={692}
                    transform={`rotate(-90 ${fx + 7} 692)`}
                    textAnchor="end"
                    fontFamily={FONT}
                    fontSize={19}
                    fill={INK}
                  >
                    {label}
                  </text>
                </g>
              )
            })}

          </g>
        )
      })}

      {/* Секционные выключатели СР НН между парами РУ (РУ1–РУ2, РУ3–РУ4) */}
      {[0, 2].map((index) => {
        const left = scheme.ruSections[index]
        const right = scheme.ruSections[index + 1]
        if (!left || !right) return null
        const leftEnd = sectionX(left) + 196
        const rightStart = sectionX(right) - 196
        const gap = rightStart - leftEnd
        const leftX = leftEnd + gap / 3
        const rightX = leftEnd + (gap * 2) / 3
        const leftId = operationalId.sectionBreaker(left.id)
        const rightId = operationalId.sectionBreaker(right.id)
        return (
          <g key={`${left.id}-${right.id}`}>
            <line x1={leftEnd} y1={RU_BUS_Y} x2={rightStart} y2={RU_BUS_Y} stroke={C04} strokeWidth={6} />
            <SwitchDevice {...switchProps(leftId, leftX, RU_BUS_Y, C04, 30)} />
            <SwitchDevice {...switchProps(rightId, rightX, RU_BUS_Y, C04, 30)} />
            <text
              x={leftX}
              y={RU_BUS_Y + 38}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={14}
              fill={INK}
            >
              {left.sectionBreaker.name}
            </text>
            <text
              x={rightX}
              y={RU_BUS_Y + 54}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={14}
              fill={INK}
            >
              {right.sectionBreaker.name}
            </text>
          </g>
        )
      })}

    </svg>
  )
}
