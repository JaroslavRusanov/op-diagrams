// Оперативная схема РТП-3100: SVG строится из структуры (`scheme`) и
// оперативного состояния (`operational`) в сторе.
//
// Взаимодействие:
// - каждый аппарат доступен с клавиатуры (role=button, Tab, Enter/пробел):
//   клик/Enter — выбрать аппарат для панели справа (все роли);
// - двойной клик / пробел при роли с правом `toggleDevice` — переключить
//   положение;
// - цвета линий и УГО — по классу напряжения (ГОСТ Р 56303-2014):
//   10 кВ — фиолетовый #6600CC, 0,4 кВ — серый #7F7F7F;
// - положение аппарата — ориентацией ножа: вертикальный нож — включён,
//   горизонтальный — отключён; пунктирная рамка — положение не задано.

import { useMemo } from 'react'
import { buildDeviceCatalog, nextDeviceState, operationalId } from '../scheme'
import type { Cell10kv, DeviceState, GroundingKind, RuSection } from '../scheme'
import { useAppStore, useCan, useOperational } from '../store'
import TitleBlock from './TitleBlock'

const C10 = '#6600CC' // 10 кВ — фиолетовый (ГОСТ Р 56303-2014, табл. 1)
const C04 = '#7F7F7F' // ниже 3 кВ — серый
const INK = '#111111'
const FONT = 'Arial, Helvetica, sans-serif'
const LINE = 3.2

const VB_W = 2240
const VB_H = 1480
const FRAME = 20
const TOP_Y = 44
const S1_Y = 112
const S2_Y = 160
const S1_BUS_X1 = 40
const S1_BUS_X2 = 1710
const S2_BUS_X1 = 760
const S2_BUS_X2 = 2200
const JUMP_R = 11
const ATS_X = 1130
const CELL_BREAKER_Y = 235
const TRANSFORMER_TOP_Y = 362
const TRANSFORMER_BOTTOM_Y = 422
const TRANSFORMER_R = 30
const MAIN_BREAKER_Y = 485
const RU_BUS_Y = 560
const FEEDER_BREAKER_Y = 622
const FEEDER_LINE_END = 686
const FEEDER_LABEL_Y = 692

/** Единый размер УГО коммутационного аппарата на всём листе. */
const SWITCH_SIZE = 30
/** Зона попадания чуть больше УГО, но меньше шага фидеров (44 px). */
const SWITCH_HIT = 38

// Основная надпись 185 × 70 мм при масштабе 4 px/мм.
const TITLE_W = 740
const TITLE_H = 280
const TITLE_X = VB_W - FRAME - TITLE_W
const TITLE_Y = VB_H - FRAME - TITLE_H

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

const STATE_WORDS: Record<DeviceState, string> = {
  closed: 'включён',
  open: 'отключён',
  reserve: 'резерв',
  unknown: 'положение не задано',
}

function formatPower(powerKva: number): string {
  return `${(powerKva / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} МВА`
}

/** Шина с «прыжками» (дугами вверх) в точках пересечения с несоединёнными ЛЭС. */
function busPath(x1: number, x2: number, y: number, crosses: number[]): string {
  const points = [...crosses].sort((a, b) => a - b)
  let d = `M ${x1} ${y}`
  for (const x of points) {
    if (x - JUMP_R <= x1 || x + JUMP_R >= x2) continue
    d += ` L ${x - JUMP_R} ${y} A ${JUMP_R} ${JUMP_R} 0 0 1 ${x + JUMP_R} ${y}`
  }
  d += ` L ${x2} ${y}`
  return d
}

function TapDot({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r={4.5} fill="#ffffff" pointerEvents="none" />
}

function GroundingMark({ x, y, kind }: { x: number; y: number; kind: GroundingKind }) {
  return (
    <g pointerEvents="none">
      <line x1={x} y1={y - 4} x2={x} y2={y + 10} stroke={INK} strokeWidth={2.4} />
      <line x1={x - 8} y1={y + 10} x2={x + 8} y2={y + 10} stroke={INK} strokeWidth={2.4} />
      <line x1={x - 5} y1={y + 14} x2={x + 5} y2={y + 14} stroke={INK} strokeWidth={2.4} />
      <line x1={x - 2} y1={y + 18} x2={x + 2} y2={y + 18} stroke={INK} strokeWidth={2.4} />
      <text
        x={x}
        y={y - 8}
        textAnchor="middle"
        fontFamily={FONT}
        fontSize={12}
        fontWeight={700}
        fill={INK}
      >
        {kind}
      </text>
    </g>
  )
}

interface SwitchProps {
  groundingBelow?: boolean
  id: string
  x: number
  y: number
  color: string
  state: DeviceState
  grounding: GroundingKind | null
  noteCount: number
  selected: boolean
  toggleable: boolean
  label: string
  onSelect: (id: string) => void
  onToggle: (id: string) => void
}

/** Коммутационный аппарат: квадрат с ножом; клик — выбор, двойной клик — переключение. */
function SwitchDevice({
  groundingBelow = false,
  id,
  x,
  y,
  color,
  state,
  grounding,
  noteCount,
  selected,
  toggleable,
  label,
  onSelect,
  onToggle,
}: SwitchProps) {
  const half = SWITCH_SIZE / 2
  const hitHalf = SWITCH_HIT / 2
  const closed = state === 'closed'
  const unknown = state === 'unknown'
  const muted = state === 'reserve'
  const inner = half * 0.55
  const stateWord = STATE_WORDS[state]
  const stateText = grounding ? `${stateWord}, заземление ${grounding}` : stateWord

  return (
    <g
      className={`scheme-device${selected ? ' selected' : ''}${toggleable ? ' interactive' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={`${label}: ${stateText}`}
      opacity={muted ? 0.55 : unknown ? 0.8 : 1}
      onClick={(event) => {
        event.stopPropagation()
        onSelect(id)
      }}
      onDoubleClick={(event) => {
        event.stopPropagation()
        if (toggleable) onToggle(id)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          onSelect(id)
        } else if (event.key === ' ') {
          event.preventDefault()
          if (toggleable) onToggle(id)
          else onSelect(id)
        }
      }}
    >
      <title>
        {label}: {stateText}
        {toggleable ? ' — двойной клик переключает положение' : ''}
      </title>
      <rect
        x={x - hitHalf}
        y={y - hitHalf}
        width={SWITCH_HIT}
        height={SWITCH_HIT}
        fill="transparent"
        pointerEvents="all"
      />
      {selected && (
        <rect
          x={x - hitHalf}
          y={y - hitHalf}
          width={SWITCH_HIT}
          height={SWITCH_HIT}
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
        x={x - hitHalf}
        y={y - hitHalf}
        width={SWITCH_HIT}
        height={SWITCH_HIT}
        rx={8}
        fill="none"
        stroke="#2563eb"
        strokeWidth={2.5}
        pointerEvents="none"
      />
      <rect
        x={x - half}
        y={y - half}
        width={SWITCH_SIZE}
        height={SWITCH_SIZE}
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
      {grounding && (
        <GroundingMark
          x={x - (groundingBelow ? 22 : half + 14)}
          y={groundingBelow ? y + half + 24 : y}
          kind={grounding}
        />
      )}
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
            fill={INK}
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
  const cellBusY = (cell: Cell10kv) => (cell.busbar === 'RTP.10.S2' ? S2_Y : S1_Y)

  const sectionX = (section: RuSection) => {
    const transformer = scheme.transformers.find((item) => item.toBusbar === section.busbar)
    return transformer ? columnOf(transformer.toBusbar) : columnOf(section.busbar)
  }

  // Пересечения ячеек 1-й секции с шиной 2-й секции: на шине 2с.ш. рисуем «прыжки».
  const s2Crossings = scheme.cells10kv
    .filter((cell) => cell.busbar !== 'RTP.10.S2')
    .map((cell) => cellX(cell))
    .filter((x) => x > S2_BUS_X1 + JUMP_R && x < S2_BUS_X2 - JUMP_R)

  const switchProps = (id: string, x: number, y: number, color: string) => ({
    id,
    x,
    y,
    color,
    state: deviceState(id),
    grounding: groundingOf(id),
    noteCount: noteCount(id),
    selected: selectedId === id,
    toggleable: canToggle,
    label: labelOf(id),
    onSelect,
    onToggle: toggle,
  })

  const transformerLabel = (cell: Cell10kv) => `${cell.number} · ${cell.name}`

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      className="operational-svg"
      role="group"
      aria-label="Оперативная схема РТП-3100: шины 10 кВ, ячейки, АВР, трансформаторы, РУ 0,4 кВ"
      onClick={() => onSelect('')}
    >
      <rect x={0} y={0} width={VB_W} height={VB_H} fill="#ffffff" />
      <rect
        x={FRAME}
        y={FRAME}
        width={VB_W - FRAME * 2}
        height={VB_H - FRAME * 2}
        fill="none"
        stroke={INK}
        strokeWidth={2}
      />

      <text
        x={VB_W / 2}
        y={46}
        textAnchor="middle"
        fontFamily={FONT}
        fontSize={26}
        fontWeight={700}
        fill={INK}
      >
        Оперативная схема РТП-3100 · 10/0,4 кВ
      </text>

      {/* 1. Линии ячеек 10 кВ и АВР (до шин, чтобы «прыжки» шин были поверх) */}
      <g>
        {scheme.cells10kv.map((cell) => {
          const x = cellX(cell)
          const busY = cellBusY(cell)
          if (cell.kind === 'incomer') {
            return (
              <line
                key={cell.id}
                x1={x}
                y1={TOP_Y}
                x2={x}
                y2={busY - 5}
                stroke={C10}
                strokeWidth={LINE}
              />
            )
          }
          const endY = transformerByCell.has(cell.id)
            ? TRANSFORMER_TOP_Y - TRANSFORMER_R
            : 320
          return (
            <line
              key={cell.id}
              x1={x}
              y1={busY + 5}
              x2={x}
              y2={endY}
              stroke={C10}
              strokeWidth={LINE}
            />
          )
        })}
        {scheme.ats.map((item) => (
          <line
            key={item.id}
            x1={ATS_X}
            y1={S1_Y + 5}
            x2={ATS_X}
            y2={S2_Y - 5}
            stroke={C10}
            strokeWidth={LINE}
          />
        ))}
      </g>

      {/* 2. Шины 10 кВ: 1с.ш. и 2с.ш. с «прыжками» на пересечениях с ячейками 1-й секции */}
      <g>
        <path
          d={busPath(S1_BUS_X1, S1_BUS_X2, S1_Y, [])}
          fill="none"
          stroke={C10}
          strokeWidth={10}
        />
        <path
          d={busPath(S2_BUS_X1, S2_BUS_X2, S2_Y, s2Crossings)}
          fill="none"
          stroke={C10}
          strokeWidth={10}
        />
        <text
          x={S1_BUS_X2 - 10}
          y={S1_Y - 14}
          textAnchor="end"
          fontFamily={FONT}
          fontSize={20}
          fontWeight={700}
          fill={INK}
        >
          {BUS_LABELS['RTP.10.S1'] ?? '1с.ш. 10 кВ'}
        </text>
        <text
          x={S2_BUS_X1 + 10}
          y={S2_Y - 14}
          fontFamily={FONT}
          fontSize={20}
          fontWeight={700}
          fill={INK}
        >
          {BUS_LABELS['RTP.10.S2'] ?? '2с.ш. 10 кВ'}
        </text>
      </g>

      {/* 3. Аппараты и подписи ячеек 10 кВ, белые точки отпаек от шин */}
      <g>
        {scheme.cells10kv.map((cell) => {
          const x = cellX(cell)
          const busY = cellBusY(cell)
          const id = operationalId.cell(cell.id)
          const transformer = transformerByCell.get(cell.id)
          const hasDevice = cell.device !== '—'

          if (cell.kind === 'incomer') {
            const alignEnd = x > VB_W - 300
            return (
              <g key={cell.id}>
                {hasDevice && <SwitchDevice {...switchProps(id, x, 70, C10)} />}
                <text
                  x={alignEnd ? x - 26 : x + 26}
                  y={58}
                  textAnchor={alignEnd ? 'end' : 'start'}
                  fontFamily={FONT}
                  fontSize={20}
                  fontWeight={700}
                  fill={INK}
                >
                  {cell.number} · {cell.name}
                </text>
                <text
                  x={alignEnd ? x - 26 : x + 26}
                  y={78}
                  textAnchor={alignEnd ? 'end' : 'start'}
                  fontFamily={FONT}
                  fontSize={16}
                  fill={INK}
                >
                  {cell.device} · ввод 10 кВ
                </text>
                <TapDot x={x} y={busY} />
              </g>
            )
          }

          return (
            <g key={cell.id}>
              {hasDevice && (
                <SwitchDevice {...switchProps(id, x, CELL_BREAKER_Y, C10)} />
              )}
              {transformer ? (
                <>
                  <text
                    x={x + 24}
                    y={CELL_BREAKER_Y - 6}
                    fontFamily={FONT}
                    fontSize={20}
                    fontWeight={700}
                    fill={INK}
                  >
                    {transformerLabel(cell)}
                  </text>
                  <text
                    x={x + 24}
                    y={CELL_BREAKER_Y + 12}
                    fontFamily={FONT}
                    fontSize={15}
                    fill={INK}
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
                  fontSize={17}
                  fill={INK}
                  opacity={hasDevice ? 1 : 0.6}
                >
                  {cell.number} · {cell.name}
                </text>
              )}
              <TapDot x={x} y={busY} />
            </g>
          )
        })}

        {scheme.ats.map((item) => {
          const id = operationalId.ats(item.id)
          const y = (S1_Y + S2_Y) / 2
          return (
            <g key={item.id}>
              <SwitchDevice
                {...switchProps(id, ATS_X, y, C10)}
                state={operational.ats[id]?.state ?? 'unknown'}
              />
              <text
                x={ATS_X - 22}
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
                x={ATS_X - 22}
                y={y + 15}
                textAnchor="end"
                fontFamily={FONT}
                fontSize={14}
                fill={INK}
              >
                {item.device}
              </text>
              <TapDot x={ATS_X} y={S1_Y} />
              <TapDot x={ATS_X} y={S2_Y} />
            </g>
          )
        })}
      </g>

      {/* 4. Трансформаторы и связи к шинам 0,4 кВ */}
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
            <text
              x={x + 40}
              y={TRANSFORMER_TOP_Y + 4}
              fontFamily={FONT}
              fontSize={19}
              fontWeight={700}
              fill={INK}
            >
              {item.name} · {formatPower(item.powerKva)}
            </text>
            <text
              x={x + 40}
              y={TRANSFORMER_TOP_Y + 23}
              fontFamily={FONT}
              fontSize={14}
              fill={INK}
            >
              {item.model}
            </text>
          </g>
        )
      })}

      {/* 5. РУ 0,4 кВ: шина, вводной АВ, секционный выключатель, фидеры */}
      {scheme.ruSections.map((section) => {
        const cx = sectionX(section)
        const busFrom = cx - 196
        const busTo = cx + 196
        const mainId = operationalId.mainBreaker(section.id)
        const feedersX = section.feeders.map((_, index) => cx - 176 + index * 44)

        return (
          <g key={section.id}>
            <rect
              x={busFrom}
              y={RU_BUS_Y - 4}
              width={busTo - busFrom}
              height={8}
              rx={2}
              fill={C04}
            />
            <TapDot x={cx} y={RU_BUS_Y} />
            <text
              x={busFrom}
              y={RU_BUS_Y - 18}
              fontFamily={FONT}
              fontSize={21}
              fontWeight={700}
              fill={INK}
            >
              {section.name}
            </text>
            <text
              x={busTo}
              y={RU_BUS_Y - 18}
              textAnchor="end"
              fontFamily={FONT}
              fontSize={15}
              fill={INK}
            >
              {section.mainBreaker.ratingA} А
            </text>

            <SwitchDevice {...switchProps(mainId, cx, MAIN_BREAKER_Y, C04)} />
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
              const label = `${feeder.n} · ${feeder.label}`
              return (
                <g key={feeder.n}>
                  <line
                    x1={fx}
                    y1={RU_BUS_Y + 5}
                    x2={fx}
                    y2={FEEDER_LINE_END}
                    stroke={C04}
                    strokeWidth={LINE}
                  />
                  <SwitchDevice {...switchProps(fid, fx, FEEDER_BREAKER_Y, C04)} groundingBelow />
                  <text
                    x={fx + 7}
                    y={FEEDER_LABEL_Y}
                    transform={`rotate(-90 ${fx + 7} ${FEEDER_LABEL_Y})`}
                    textAnchor="end"
                    fontFamily={FONT}
                    fontSize={17}
                    fill={INK}
                  >
                    {label}
                  </text>
                  <TapDot x={fx} y={RU_BUS_Y} />
                </g>
              )
            })}
          </g>
        )
      })}

      {/* 6. Секционные выключатели СР НН между парами РУ (РУ1–РУ2, РУ3–РУ4) */}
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
            <line
              x1={leftEnd}
              y1={RU_BUS_Y}
              x2={rightStart}
              y2={RU_BUS_Y}
              stroke={C04}
              strokeWidth={6}
            />
            <SwitchDevice {...switchProps(leftId, leftX, RU_BUS_Y, C04)} />
            <SwitchDevice {...switchProps(rightId, rightX, RU_BUS_Y, C04)} />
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

      {/* 7. Пояснения к нестандартизованным обозначениям — над основной надписью */}
      <g fontFamily={FONT} fill={INK}>
        <text x={TITLE_X + 12} y={1046} fontSize={13} fontWeight={700}>
          Пояснения:
        </text>
        <text x={TITLE_X + 12} y={1065} fontSize={12}>
          Цвет — класс напряжения: 10 кВ — фиолетовый, 0,4 кВ — серый.
        </text>
        <text x={TITLE_X + 12} y={1083} fontSize={12}>
          Положение: нож вертикально — включён, горизонтально — отключён; пунктир — не задано.
        </text>
        <text x={TITLE_X + 12} y={1101} fontSize={12}>
          Заземление: ЗН — заземляющий нож, ПЗ — переносное заземление (только на отключённом
          аппарате).
        </text>
        <text x={TITLE_X + 12} y={1119} fontSize={12}>
          Белые точки — отпайки от шин; дуга на шине — «прыжок» через несоединённую линию.
        </text>
        <text x={TITLE_X + 12} y={1137} fontSize={12}>
          Показана РТП-3100; ТП-3101…3106 есть в модели, но на лист не выведены.
        </text>
      </g>

      {/* 8. Основная надпись (штамп) в правом нижнем углу листа */}
      <TitleBlock
        x={TITLE_X}
        y={TITLE_Y}
        object={`РТП-3100 · ${scheme.meta.object}`}
        organization={scheme.meta.organization}
      />
    </svg>
  )
}
