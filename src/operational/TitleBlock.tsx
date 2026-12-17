// Рисунок А.1 (Изм. № 1), 185 × 70 мм; 4 единицы SVG на мм.
const APPROVAL_COLUMNS = [
  { center: 70, heading: ['Должность'], number: 5 },
  { center: 200, heading: ['Фамилия,', 'инициалы'], number: 6 },
  { center: 360, heading: ['Подпись', '(собственноручная / УКЭП)'], number: 7 },
  { center: 480, heading: ['Дата'], number: 8 },
]

const AGREEMENT_COLUMNS = [
  { center: 70, heading: ['Должность'], number: 9 },
  { center: 200, heading: ['Фамилия,', 'инициалы'], number: 10 },
  { center: 380, heading: ['Реквизиты письма о согласовании', '(дата и исходящий номер)'], number: 11 },
]

function CellText({ x, y, lines }: { x: number; y: number; lines: string[] }) {
  return (
    <text x={x} y={y} textAnchor="middle">
      {lines.map((line, index) => (
        <tspan key={line} x={x} dy={index === 0 ? 0 : 14}>{line}</tspan>
      ))}
    </text>
  )
}

interface Props {
  x: number
  y: number
  object: string
  organization: string
}

export default function TitleBlock({ x, y, object, organization }: Props) {
  return (
    <g
      className="title-block"
      role="group"
      aria-label="Основная надпись по ГОСТ Р 56303-2014"
      transform={`translate(${x} ${y})`}
      fontFamily="Arial, Helvetica, sans-serif"
      fontSize={11.5}
      fill="#111111"
    >
      <rect width={740} height={280} fill="#ffffff" stroke="#111111" strokeWidth={2} />
      <path
        d="M 500 0 V 280 M 620 0 V 80 M 0 80 H 740 M 0 40 H 500 M 0 140 H 500 M 0 180 H 500 M 0 220 H 500 M 140 40 V 140 M 260 40 V 140 M 460 40 V 140 M 140 180 V 280 M 260 180 V 280"
        fill="none"
        stroke="#111111"
        strokeWidth={1.2}
      />
      <CellText x={250} y={24} lines={['Утвердил']} />
      {APPROVAL_COLUMNS.map(({ center, heading, number }) => (
        <g key={number}>
          <CellText x={center} y={heading.length === 1 ? 64 : 57} lines={heading} />
          <CellText x={center} y={114} lines={[`— (${number})`]} />
        </g>
      ))}
      <CellText x={250} y={156} lines={[
        'Согласовано с субъектом оперативно-диспетчерского управления',
        'в электроэнергетике',
      ]} />
      {AGREEMENT_COLUMNS.map(({ center, heading, number }) => (
        <g key={number}>
          <CellText x={center} y={heading.length === 1 ? 204 : 197} lines={heading} />
          <CellText x={center} y={254} lines={[`— (${number})`]} />
        </g>
      ))}
      <CellText x={560} y={44} lines={[`${organization} (12)`]} />
      <CellText x={680} y={44} lines={['Филиал: — (13)']} />
      <CellText x={620} y={116} lines={[
        'Нормальная схема',
        'электрических соединений',
        `${object} (1)`,
        'Год действия: — (14)',
        'Вводится в действие: — (15)',
        'Должность: — (2)',
        'Фамилия, инициалы: — (3)',
        'Дата разработки: — (4)',
      ]} />
    </g>
  )
}
