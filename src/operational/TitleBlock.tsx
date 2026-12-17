// Основная надпись (штамп) по рисунку А.1 приложения А ГОСТ Р 56303-2014
// (с Изменением № 1). Размеры: 185 × 70 мм; ширины граф 35, 30, 50, 10, 30,
// 30 мм; высоты строк 10, 10, 15, 10, 10, 15 мм. Масштаб листа — 4 px/мм.
// Обязательные графы: (1), (5)–(11), (15); необязательные — (2)–(4),
// (12)–(14). Поля подписей/согласований оставлены под заполнение.

const FONT = 'Arial, Helvetica, sans-serif'
const INK = '#111111'

/** px при масштабе 4 px/мм: 35, 30, 50, 10, 30, 30 мм. */
const COLS = [140, 120, 200, 40, 120, 120]
/** px: 10, 10, 15, 10, 10, 15 мм. */
const ROWS = [40, 40, 60, 40, 40, 60]

const WIDTH = COLS.reduce((sum, value) => sum + value, 0)
const HEIGHT = ROWS.reduce((sum, value) => sum + value, 0)

/** Вертикальные линии внутри каждой строки (x относительно левого края). */
const ROW_DIVIDERS: number[][] = [
  [], // (1) — во всю ширину
  [140, 260, 460, 620], // (5), (6), (7), (8)
  [140, 260, 460], // (9), (10), (11)
  [140, 260, 460], // (2), (3), (4)
  [140, 500, 620], // (12), (13), (14)
  [140], // (15)
]

interface Props {
  x: number
  y: number
  /** Диспетчерское наименование объекта для графы (1). */
  object?: string
  /** Фирменное наименование юридического лица для графы (12). */
  organization?: string
}

function CellText({
  x,
  y,
  lines,
  bold = false,
  size = 11.5,
}: {
  x: number
  y: number
  lines: string[]
  bold?: boolean
  size?: number
}) {
  return (
    <text
      x={x + 6}
      y={y + (lines.length > 1 ? 16 : 17)}
      fontFamily={FONT}
      fontSize={size}
      fontWeight={bold ? 700 : 400}
      fill={INK}
    >
      {lines.map((line, index) => (
        <tspan key={line} x={x + 6} dy={index === 0 ? 0 : 15}>
          {line}
        </tspan>
      ))}
    </text>
  )
}

export default function TitleBlock({
  x,
  y,
  object = 'РТП-3100',
  organization = '—',
}: Props) {
  const ys = [0]
  for (const height of ROWS) ys.push(ys[ys.length - 1] + height)

  return (
    <g className="title-block" role="group" aria-label="Основная надпись по ГОСТ Р 56303-2014">
      <rect
        x={x}
        y={y}
        width={WIDTH}
        height={HEIGHT}
        fill="#ffffff"
        stroke={INK}
        strokeWidth={2}
      />

      {/* Горизонтальные линии сетки строк */}
      {ys.slice(1, -1).map((rowY) => (
        <line
          key={rowY}
          x1={x}
          y1={y + rowY}
          x2={x + WIDTH}
          y2={y + rowY}
          stroke={INK}
          strokeWidth={1.2}
        />
      ))}

      {/* Вертикальные линии по строкам (с учётом объединённых ячеек) */}
      {ys.slice(0, -1).map((rowY, rowIndex) =>
        ROW_DIVIDERS[rowIndex].map((colX) => (
          <line
            key={`${rowIndex}-${colX}`}
            x1={x + colX}
            y1={y + rowY}
            x2={x + colX}
            y2={y + rowY + ROWS[rowIndex]}
            stroke={INK}
            strokeWidth={1.2}
          />
        )),
      )}

      {/* Строка 1: диспетчерское наименование объекта и схема — графа (1) */}
      <CellText
        x={x}
        y={y + ys[0]}
        bold
        size={12.5}
        lines={[
          'Нормальная схема электрических соединений на ________ (1)',
          `Объект: ${object}`,
        ]}
      />

      {/* Строка 2: Утвердил — графы (5)–(8) */}
      <CellText x={x} y={y + ys[1]} bold lines={['Утвердил (5)']} />
      <CellText x={x + 140} y={y + ys[1]} lines={['Должность (5)', '—']} />
      <CellText x={x + 260} y={y + ys[1]} lines={['Фамилия, инициалы (6)', '—']} />
      <CellText x={x + 460} y={y + ys[1]} lines={['Подпись / УКЭП (7)', '—']} />
      <CellText x={x + 620} y={y + ys[1]} lines={['Дата (8)', '—']} />

      {/* Строка 3: Согласовано с субъектом ОДУ — графы (9)–(11) */}
      <CellText x={x} y={y + ys[2]} bold lines={['Согласовано (9)']} />
      <CellText x={x + 140} y={y + ys[2]} lines={['Должность (9)', '—']} />
      <CellText x={x + 260} y={y + ys[2]} lines={['Фамилия, инициалы (10)', '—']} />
      <CellText
        x={x + 460}
        y={y + ys[2]}
        lines={['Реквизиты письма о согласовании', 'с субъектом ОДУ (11): —']}
      />

      {/* Строка 4: Разработал — графы (2)–(4) */}
      <CellText x={x} y={y + ys[3]} bold lines={['Разработал (2)']} />
      <CellText x={x + 140} y={y + ys[3]} lines={['Должность (2)', '—']} />
      <CellText x={x + 260} y={y + ys[3]} lines={['Фамилия, инициалы (3)', '—']} />
      <CellText x={x + 460} y={y + ys[3]} lines={['Дата разработки (4): —']} />

      {/* Строка 5: Организация и год — графы (12)–(14) */}
      <CellText x={x} y={y + ys[4]} lines={['Организация (12)']} />
      <CellText
        x={x + 140}
        y={y + ys[4]}
        lines={[organization, 'Наименование филиала (13): —']}
      />
      <CellText x={x + 500} y={y + ys[4]} lines={['Год действия (14)']} />
      <CellText x={x + 620} y={y + ys[4]} lines={['—']} />

      {/* Строка 6: дата ввода в действие — графа (15) */}
      <CellText x={x} y={y + ys[5]} bold lines={['Дата ввода', 'в действие (15)']} />
      <CellText x={x + 140} y={y + ys[5]} lines={['—', 'Лист 1 · Листов 1']} />
    </g>
  )
}
