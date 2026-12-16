const V10 = '#6600CC' // 10 кВ — фиолетовый (ГОСТ Р 56303-2014, табл. 1)
const V04 = '#7F7F7F' // ниже 3 кВ — серый
const INK = '#111111'
const LINE = 3.2

const FONT = 'Arial, Helvetica, sans-serif'

interface SwitchProps {
  x: number
  y: number
  color: string
  tag: string
  name: string
}

/** Разъединитель, включён (ГОСТ Р 56303-2014, табл. Б.1, поз. 31, форма I). */
function Disconnector({ x, y, color, tag, name }: SwitchProps) {
  return (
    <g>
      <line x1={x} y1={y - 50} x2={x} y2={y - 14} stroke={color} strokeWidth={LINE} />
      <line x1={x - 11} y1={y - 14} x2={x + 11} y2={y - 14} stroke={color} strokeWidth={LINE} />
      <line x1={x} y1={y - 14} x2={x} y2={y + 14} stroke={color} strokeWidth={LINE} />
      <line x1={x - 11} y1={y + 14} x2={x + 11} y2={y + 14} stroke={color} strokeWidth={LINE} />
      <line x1={x} y1={y + 14} x2={x} y2={y + 50} stroke={color} strokeWidth={LINE} />
      <Label x={x + 30} y={y - 6} tag={tag} name={name} />
    </g>
  )
}

/** Выключатель, включён (табл. Б.1, поз. 25, форма I). */
function Breaker({ x, y, color, tag, name }: SwitchProps) {
  return (
    <g>
      <line x1={x} y1={y - 50} x2={x} y2={y - 18} stroke={color} strokeWidth={LINE} />
      <rect
        x={x - 18}
        y={y - 18}
        width={36}
        height={36}
        fill="#ffffff"
        stroke={color}
        strokeWidth={LINE}
      />
      <line x1={x} y1={y - 12} x2={x} y2={y + 12} stroke={color} strokeWidth={LINE} />
      <line x1={x} y1={y + 18} x2={x} y2={y + 50} stroke={color} strokeWidth={LINE} />
      <Label x={x + 32} y={y - 6} tag={tag} name={name} />
    </g>
  )
}

interface TransformerProps {
  x: number
  topY: number
  tag: string
}

/** Трансформатор двухобмоточный (табл. Б.1, поз. 6); обмотки — цветом своего класса. */
function Transformer({ x, topY, tag }: TransformerProps) {
  const r = 42
  const top = topY + r
  const bottom = top + 64
  return (
    <g>
      <line x1={x} y1={topY - 18} x2={x} y2={top - r} stroke={V10} strokeWidth={LINE} />
      <circle cx={x} cy={top} r={r} fill="none" stroke={V10} strokeWidth={LINE} />
      <circle cx={x} cy={bottom} r={r} fill="none" stroke={V04} strokeWidth={LINE} />
      <line x1={x} y1={bottom + r} x2={x} y2={bottom + r + 26} stroke={V04} strokeWidth={LINE} />
      <text
        x={x + 62}
        y={top + 4}
        fontFamily={FONT}
        fontSize={15}
        fontWeight={700}
        fill={INK}
      >
        {tag}
      </text>
      <text x={x + 62} y={top + 24} fontFamily={FONT} fontSize={13} fill={INK}>
        трансформатор 10/0,4 кВ
      </text>
      <text x={x + 62} y={top + 44} fontFamily={FONT} fontSize={12} fill={INK}>
        Sном = 1,25 МВА
      </text>
    </g>
  )
}

/**
 * Автоматический выключатель, включён (табл. Б.1, поз. 38, форма I:
 * Т-контакт + зачернённый расцепитель).
 */
function AutoBreaker({ x, y, color, tag, name }: SwitchProps) {
  const half = 13
  const sq = 6
  return (
    <g>
      <line x1={x} y1={y - 80} x2={x} y2={y - 26} stroke={color} strokeWidth={LINE} />
      <line x1={x - half} y1={y - 26} x2={x + half} y2={y - 26} stroke={color} strokeWidth={LINE} />
      <rect
        x={x - sq}
        y={y - 26}
        width={sq * 2}
        height={sq * 2}
        fill={INK}
        stroke={color}
        strokeWidth={LINE}
      />
      <line x1={x} y1={y - 14} x2={x} y2={y + 12} stroke={color} strokeWidth={LINE} />
      <line x1={x - half} y1={y + 12} x2={x + half} y2={y + 12} stroke={color} strokeWidth={LINE} />
      <line x1={x} y1={y + 12} x2={x} y2={y + 80} stroke={color} strokeWidth={LINE} />
      <Label x={x + 34} y={y - 14} tag={tag} name={name} />
    </g>
  )
}

function Label({ x, y, tag, name }: { x: number; y: number; tag: string; name: string }) {
  return (
    <g>
      <text x={x} y={y} fontFamily={FONT} fontSize={15} fontWeight={700} fill={INK}>
        {tag}
      </text>
      <text x={x} y={y + 19} fontFamily={FONT} fontSize={12.5} fill={INK}>
        {name}
      </text>
    </g>
  )
}

/** Шина: залитая полоса цвета класса напряжения, отпайка — белой точкой. */
function Bus({
  x1,
  x2,
  y,
  color,
  title,
  tapX,
}: {
  x1: number
  x2: number
  y: number
  color: string
  title: string
  tapX: number
}) {
  return (
    <g>
      <text x={x1} y={y - 14} fontFamily={FONT} fontSize={14} fontWeight={700} fill={INK}>
        {title}
      </text>
      <rect x={x1} y={y - 6} width={x2 - x1} height={12} rx={2} fill={color} />
      <circle cx={tapX} cy={y} r={4.5} fill="#ffffff" />
    </g>
  )
}

export default function FragmentScheme() {
  return (
    <svg
      viewBox="0 0 980 1120"
      role="img"
      aria-label="Фрагмент схемы: шина 10 кВ, выключатель с разъединителями, трансформатор 10/0,4 кВ, автоматический выключатель и шина 0,4 кВ"
      className="fragment-svg"
    >
      <rect x="24" y="24" width="932" height="1072" rx="4" fill="#ffffff" stroke="#d0d5dd" />

      <text x="56" y="66" fontFamily={FONT} fontSize={20} fontWeight={700} fill={INK}>
        Фрагмент нормальной схемы
      </text>
      <text x="56" y="90" fontFamily={FONT} fontSize={13.5} fill="#4b5563">
        Ввод 10 кВ — трансформатор 10/0,4 кВ — шина 0,4 кВ
      </text>
      <text x={924} y={66} textAnchor="end" fontFamily={FONT} fontSize={11.5} fill="#6b7280">
        иллюстративный фрагмент
      </text>
      <text x={924} y={84} textAnchor="end" fontFamily={FONT} fontSize={11.5} fill="#6b7280">
        нормальный режим
      </text>

      <line x1={490} y1={180} x2={490} y2={220} stroke={V10} strokeWidth={LINE} />
      <Bus x1={240} x2={740} y={180} color={V10} title="Шина 10 кВ" tapX={490} />

      <Disconnector x={490} y={260} color={V10} tag="QS1" name="шинный разъединитель" />
      <Breaker x={490} y={360} color={V10} tag="QF1" name="выключатель 10 кВ" />
      <Disconnector x={490} y={460} color={V10} tag="QS2" name="линейный разъединитель" />

      <Transformer x={490} topY={528} tag="Т1" />

      <line x1={490} y1={862} x2={490} y2={920} stroke={V04} strokeWidth={LINE} />

      <AutoBreaker x={490} y={782} color={V04} tag="QF2" name="автоматический выключатель 0,4 кВ" />

      <Bus x1={240} x2={740} y={920} color={V04} title="Шина 0,4 кВ" tapX={490} />

      <line x1={72} y1={1016} x2={112} y2={1016} stroke={V10} strokeWidth={4} />
      <text x={122} y={1020} fontFamily={FONT} fontSize={11.5} fill={INK}>
        10 кВ — фиолетовый (102:0:204)
      </text>
      <line x1={352} y1={1016} x2={392} y2={1016} stroke={V04} strokeWidth={4} />
      <text x={402} y={1020} fontFamily={FONT} fontSize={11.5} fill={INK}>
        0,4 кВ — серый (127:127:127)
      </text>
      <text x={72} y={1048} fontFamily={FONT} fontSize={11.5} fill="#4b5563">
        Все коммутационные аппараты показаны в нормальном (замкнутом) положении; отпайки от
        шин — белыми точками.
      </text>
      <text x={72} y={1066} fontFamily={FONT} fontSize={11.5} fill="#4b5563">
        УГО и цвета — по ГОСТ Р 56303-2014; фрагмент иллюстративный, не документ.
      </text>
    </svg>
  )
}
