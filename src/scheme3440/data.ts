import type {
  Scene,
  SceneBoundary,
  SceneBox,
  SceneBus,
  SceneCable,
  SceneDevice,
  SceneMark,
  SceneText,
  Voltage,
} from './types'

// ---------------------------------------------------------------------------
// Построение сцены. Координаты — в единицах viewBox (2200 × 3360).
// ---------------------------------------------------------------------------

let seq = 0
const uid = (prefix: string) => `${prefix}-${++seq}`

const boxes: SceneBox[] = []
const buses: SceneBus[] = []
const cables: SceneCable[] = []
const devices: SceneDevice[] = []
const texts: SceneText[] = []
const boundaries: SceneBoundary[] = []
const marks: SceneMark[] = []

const addBox = (b: Omit<SceneBox, 'id'>) => {
  boxes.push({ id: uid('box'), ...b })
}

const addBus = (b: Omit<SceneBus, 'id'>) => {
  buses.push({ id: uid('bus'), ...b })
}

const addCable = (c: Omit<SceneCable, 'id'>) => {
  cables.push({ id: uid('cab'), ...c })
}

const addDevice = (d: Omit<SceneDevice, 'id'>) => {
  devices.push({ id: uid('dev'), ...d })
}

const addText = (t: Omit<SceneText, 'id'>) => {
  texts.push({ id: uid('txt'), ...t })
}

const addBoundary = (b: Omit<SceneBoundary, 'id'>) => {
  boundaries.push({ id: uid('bnd'), ...b })
}

const addMark = (m: Omit<SceneMark, 'id'>) => {
  marks.push({ id: uid('mark'), ...m })
}

const V6: Voltage = '6kV'
const V04: Voltage = '0.4kV'

// ---------------------------------------------------------------------------
// Заголовок листа
// ---------------------------------------------------------------------------

addText({
  x: 1100,
  y: 34,
  text: 'Александро-Невская Мануфактура',
  size: 22,
  color: '#b00000',
  anchor: 'middle',
  weight: 600,
})
addText({
  x: 1100,
  y: 62,
  text: 'ЖК Эталон на Неве, Обуховской об., д. 70',
  size: 19,
  color: '#b00000',
  anchor: 'middle',
})

// ---------------------------------------------------------------------------
// ПС-34
// ---------------------------------------------------------------------------

addBox({ x: 520, y: 100, w: 760, h: 360, title: 'ПС-34', titleX: 900, titleY: 128, dashed: true })

addBus({ x1: 600, y1: 180, x2: 1200, y2: 180, voltage: V6 })
addText({ x: 900, y: 208, text: '6 кВ', size: 10, color: '#004d00', anchor: 'middle' })

// секционный аппарат на шине между 151 и 147
addDevice({
  kind: 'busSection',
  x: 910,
  y: 180,
  state: 'closed',
  voltage: V6,
})

interface PsCell {
  x: number
  num: string
  name: string
}

const psCells: PsCell[] = [
  { x: 660, num: '150', name: 'В ф.150' },
  { x: 820, num: '151', name: 'В ф.151' },
  { x: 1000, num: '147', name: 'В ф.147' },
  { x: 1140, num: '148', name: 'В ф.148' },
]

psCells.forEach((cell) => {
  addText({ x: cell.x, y: 160, text: cell.num, size: 13, anchor: 'middle' })
  addDevice({
    kind: 'breaker',
    x: cell.x,
    y: 220,
    state: 'closed',
    voltage: V6,
    label: cell.name,
    labelSide: 'right',
    labelDx: 16,
  })
  addCable({
    points: [
      [cell.x, 240],
      [cell.x, 300],
    ],
    voltage: V6,
    width: 4,
  })
  // заземляющий нож на кабеле
  addCable({
    points: [
      [cell.x, 270],
      [cell.x - 18, 270],
    ],
    voltage: V6,
    width: 2.5,
    arrow: 'none',
  })
  addDevice({
    kind: 'groundSwitch',
    x: cell.x - 18,
    y: 270,
    state: 'open',
    voltage: V6,
    variant: 'hv',
  })
  addText({
    x: cell.x - 12,
    y: 324,
    text: ['АСБ', '(3x240)', 'L=1805 м.'],
    size: 9,
    anchor: 'end',
    lineHeight: 11,
  })
})

// Красная граница балансовой принадлежности
addBoundary({
  x1: 545,
  y1: 312,
  x2: 1200,
  y2: 312,
  above: 'ПАО "Россети Ленэнерго"',
  below: 'ООО АНМ',
  aboveX: 875,
  aboveY: 300,
  belowX: 875,
  belowY: 334,
})

// ---------------------------------------------------------------------------
// Кабели ПС-34 → РТП-3440 (вводы 150/151 в ячейку 7, 147/148 в ячейку 12)
// ---------------------------------------------------------------------------

addCable({
  points: [
    [660, 300],
    [660, 470],
    [60, 470],
    [60, 1195],
    [814, 1195],
    [814, 1080],
  ],
  voltage: V6,
  width: 4,
  arrow: 'none',
})
addCable({
  points: [
    [820, 300],
    [820, 482],
    [78, 482],
    [78, 1210],
    [846, 1210],
    [846, 1080],
  ],
  voltage: V6,
  width: 4,
  arrow: 'none',
})
addCable({
  points: [
    [1000, 300],
    [1000, 470],
    [2140, 470],
    [2140, 1195],
    [1244, 1195],
    [1244, 1080],
  ],
  voltage: V6,
  width: 4,
  arrow: 'none',
})
addCable({
  points: [
    [1140, 300],
    [1140, 482],
    [2158, 482],
    [2158, 1210],
    [1276, 1210],
    [1276, 1080],
  ],
  voltage: V6,
  width: 4,
  arrow: 'none',
})

// ---------------------------------------------------------------------------
// РТП-3440
// ---------------------------------------------------------------------------

addBox({
  x: 120,
  y: 500,
  w: 1960,
  h: 680,
  title: 'РТП-3440',
  titleX: 1100,
  titleY: 528,
  dashed: true,
})

addBus({ x1: 200, y1: 620, x2: 1000, y2: 620, voltage: V6 })
addBus({ x1: 1180, y1: 620, x2: 1980, y2: 620, voltage: V6 })
addText({ x: 600, y: 600, text: '1 сш. 6 кВ', size: 11, anchor: 'middle' })
addText({ x: 1580, y: 600, text: '2 сш. 6 кВ', size: 11, anchor: 'middle' })

// границы владельцев
addBoundary({
  x1: 700,
  y1: 548,
  x2: 700,
  y2: 1160,
  above: 'АО "РЭС"',
  below: '',
  aboveX: 470,
  aboveY: 566,
})
addText({ x: 860, y: 566, text: 'ООО АНМ', size: 12, color: '#b00000', anchor: 'middle' })
addText({ x: 1330, y: 566, text: 'ООО АНМ', size: 12, color: '#b00000', anchor: 'middle' })
addBoundary({
  x1: 1480,
  y1: 548,
  x2: 1480,
  y2: 1160,
  above: '',
  below: '',
})
addText({ x: 1720, y: 566, text: 'АО "РЭС"', size: 12, color: '#b00000', anchor: 'middle' })

interface RtpCell {
  x: number
  number: string
  link: string
  outgoing?: string
  incoming?: string[]
}

const rtpCells: RtpCell[] = [
  { x: 270, number: '4', link: '3441/2', outgoing: 'ТП-3441' },
  { x: 480, number: '5', link: '3442/1', outgoing: 'ТП-3442' },
  { x: 830, number: '7', link: 'ф.150/151', incoming: ['ф.150', 'ф.151'] },
  { x: 1260, number: '12', link: 'ф.147/148', incoming: ['ф.147', 'ф.148'] },
  { x: 1600, number: '14', link: '3441/8', outgoing: 'ТП-3441' },
  { x: 1850, number: '15', link: '3442/6', outgoing: 'ТП-3442' },
]

const rtpCellLabels = (x: number, link: string) => {
  addText({
    x: x + 13,
    y: 662,
    text: ['ШР', `КЛ ${link}`],
    size: 8.5,
    lineHeight: 10,
  })
  addText({
    x: x + 13,
    y: 694,
    text: ['ЗН ШР', `КЛ ${link}`],
    size: 7.5,
    lineHeight: 9,
  })
  addText({ x: x + 13, y: 752, text: ['В КЛ', link], size: 8.5, lineHeight: 10 })
  addText({ x: x + 13, y: 800, text: 'ТТ', size: 9 })
  addText({ x: x + 13, y: 847, text: ['ЛР КЛ', link], size: 8.5, lineHeight: 10 })
  addText({ x: x - 52, y: 899, text: 'ОПН', size: 8, anchor: 'end' })
  addText({
    x: x + 13,
    y: 917,
    text: ['ЗН ЛР', `КЛ ${link}`],
    size: 7.5,
    lineHeight: 9,
  })
}

rtpCells.forEach((cell) => {
  addText({ x: cell.x, y: 602, text: cell.number, size: 11, anchor: 'middle' })

  const dual = Boolean(cell.incoming?.length)
  const bottom = dual ? 1050 : 1080

  // основной ствол ячейки
  addCable({
    points: [
      [cell.x, 620],
      [cell.x, bottom],
    ],
    voltage: V6,
    width: 3,
    arrow: 'none',
  })

  addDevice({
    kind: 'disconnector',
    x: cell.x,
    y: 670,
    state: 'closed',
    voltage: V6,
  })
  // ЗН ШР
  addCable({
    points: [
      [cell.x, 705],
      [cell.x - 18, 705],
    ],
    voltage: V6,
    width: 2.2,
    arrow: 'none',
  })
  addDevice({ kind: 'groundSwitch', x: cell.x - 18, y: 705, state: 'open', voltage: V6 })

  addDevice({ kind: 'breaker', x: cell.x, y: 760, state: 'closed', voltage: V6 })
  addDevice({ kind: 'ct', x: cell.x, y: 805, voltage: V6 })
  addDevice({ kind: 'disconnector', x: cell.x, y: 855, state: 'closed', voltage: V6 })

  // ОПН
  addCable({
    points: [
      [cell.x, 895],
      [cell.x - 20, 895],
    ],
    voltage: V6,
    width: 2.2,
    arrow: 'none',
  })
  addDevice({ kind: 'arrester', x: cell.x - 20, y: 895, voltage: V6 })

  // ЗН ЛР
  addCable({
    points: [
      [cell.x, 925],
      [cell.x - 18, 925],
    ],
    voltage: V6,
    width: 2.2,
    arrow: 'none',
  })
  addDevice({ kind: 'groundSwitch', x: cell.x - 18, y: 925, state: 'open', voltage: V6 })

  rtpCellLabels(cell.x, cell.link)

  if (dual) {
    // два кабельных ввода, объединённых на нижней клемме ячейки
    addCable({
      points: [
        [cell.x - 16, 1050],
        [cell.x + 16, 1050],
      ],
      voltage: V6,
      width: 4,
      arrow: 'none',
    })
    addCable({
      points: [
        [cell.x - 16, 1050],
        [cell.x - 16, 1080],
      ],
      voltage: V6,
      width: 4,
      arrow: 'end',
    })
    addCable({
      points: [
        [cell.x + 16, 1050],
        [cell.x + 16, 1080],
      ],
      voltage: V6,
      width: 4,
      arrow: 'end',
    })
    if (cell.incoming) {
      addText({
        x: cell.x - 24,
        y: 1072,
        text: cell.incoming[0],
        size: 7.5,
        anchor: 'end',
      })
      addText({
        x: cell.x + 24,
        y: 1072,
        text: cell.incoming[1],
        size: 7.5,
        anchor: 'start',
      })
    }
  } else {
    addCable({
      points: [
        [cell.x, 1080],
        [cell.x, 1082],
      ],
      voltage: V6,
      width: 4,
      arrow: 'end',
    })
    if (cell.outgoing) {
      addText({
        x: cell.x + 8,
        y: 1010,
        text: cell.outgoing,
        size: 8,
        rotate: -90,
      })
    }
  }
})

// ---------------------------------------------------------------------------
// Кабели РТП-3440 → ТП-3441 / ТП-3442
// ---------------------------------------------------------------------------

addCable({
  points: [
    [270, 1080],
    [270, 1150],
    [140, 1150],
    [140, 1440],
    [340, 1440],
    [340, 1400],
  ],
  voltage: V6,
  width: 4,
  arrow: 'end',
  label: ['АПвПу2г', '3x(1x240/70)'],
  labelX: 300,
  labelY: 1164,
  labelSize: 8,
})

addCable({
  points: [
    [480, 1080],
    [480, 1160],
    [108, 1160],
    [108, 2280],
    [260, 2280],
    [260, 2260],
  ],
  voltage: V6,
  width: 4,
  arrow: 'end',
  label: ['АПвПу2г', '3x(1x240/70)'],
  labelX: 100,
  labelY: 1560,
  labelRotate: -90,
  labelSize: 8,
})

addCable({
  points: [
    [1100, 1400],
    [1100, 1450],
    [1600, 1450],
    [1600, 1080],
  ],
  voltage: V6,
  width: 4,
  arrow: 'none',
  label: ['АПвПу2г', '3x(1x240/70)'],
  labelX: 1350,
  labelY: 1464,
  labelSize: 8,
})

addCable({
  points: [
    [1160, 2260],
    [1160, 2290],
    [1940, 2290],
    [1940, 1200],
    [1850, 1200],
    [1850, 1080],
  ],
  voltage: V6,
  width: 4,
  arrow: 'none',
  label: ['АПвПу2г', '3x(1x240/70)'],
  labelX: 1948,
  labelY: 1650,
  labelRotate: -90,
  labelSize: 8,
})

export const builders = {
  addBox,
  addBus,
  addCable,
  addDevice,
  addText,
  addBoundary,
  V6,
  V04,
}

// ---------------------------------------------------------------------------
// ТП-3441
// ---------------------------------------------------------------------------

addBox({
  x: 120,
  y: 1220,
  w: 1420,
  h: 800,
  title: 'ТП-3441',
  titleX: 830,
  titleY: 1248,
  dashed: true,
})

addBus({ x1: 180, y1: 1300, x2: 600, y2: 1300, voltage: V6 })
addBus({ x1: 680, y1: 1300, x2: 1120, y2: 1300, voltage: V6 })
addText({ x: 390, y: 1264, text: '1 сш. 6кВ RM-6', size: 9, anchor: 'middle' })
addText({ x: 900, y: 1264, text: '2 сш. 6кВ RM-6', size: 9, anchor: 'middle' })

type Tp6Kind = 'reserve' | 'loadSwitch' | 'sectionSwitch' | 'transformerBreaker'

interface Tp6Cell {
  x: number
  number: string
  kind: Tp6Kind
  state: 'open' | 'closed'
  name: string
  ground?: string
  side?: 'left' | 'right'
  outgoing?: boolean
}

const tp6Cell = (cell: Tp6Cell & { busY?: number }) => {
  const busY = cell.busY ?? 1300
  addText({ x: cell.x, y: busY - 18, text: cell.number, size: 10, anchor: 'middle' })
  addCable({
    points: [
      [cell.x, busY],
      [cell.x, busY + 100],
    ],
    voltage: V6,
    width: 3,
    arrow: cell.kind === 'reserve' || cell.outgoing ? 'end' : 'none',
  })
  if (cell.kind === 'transformerBreaker') {
    addDevice({
      kind: 'breaker',
      x: cell.x,
      y: busY + 35,
      state: cell.state,
      voltage: V6,
    })
    addText({
      x: cell.x + 13,
      y: busY + 22,
      text: cell.name,
      size: 8,
    })
    // блок Б
    addMark({
      kind: 'rect',
      x: cell.x - 40,
      y: busY + 27,
      w: 18,
      h: 16,
      stroke: '#111',
      fill: '#fff',
      width: 1.4,
    })
    addText({ x: cell.x - 31, y: busY + 38, text: 'Б', size: 9, anchor: 'middle' })
    // VIP-300
    addMark({
      kind: 'rect',
      x: cell.x - 26,
      y: busY + 47,
      w: 52,
      h: 14,
      stroke: '#111',
      fill: '#fff',
      width: 1.2,
    })
    addText({ x: cell.x, y: busY + 58, text: 'VIP-300', size: 6.8, anchor: 'middle' })
    // СРа
    addMark({
      kind: 'circle',
      x: cell.x,
      y: busY + 78,
      r: 7,
      stroke: '#111',
      fill: '#fff',
      width: 1.2,
    })
    addText({ x: cell.x + 11, y: busY + 82, text: 'СРа', size: 7.5 })
    if (cell.ground) {
      addCable({
        points: [
          [cell.x, busY + 55],
          [cell.x - 22, busY + 55],
        ],
        voltage: V6,
        width: 2,
        arrow: 'none',
      })
      addDevice({
        kind: 'groundSwitch',
        x: cell.x - 22,
        y: busY + 55,
        state: 'open',
        voltage: V6,
      })
      addText({
        x: cell.x - 34,
        y: busY + 62,
        text: cell.ground,
        size: 6.2,
        rotate: -90,
        anchor: 'end',
      })
    }
  } else {
    addDevice({
      kind: 'loadSwitch',
      x: cell.x,
      y: busY + 35,
      state: cell.state,
      voltage: V6,
    })
    const anchor = cell.side === 'left' ? 'end' : 'start'
    const dx = cell.side === 'left' ? -11 : 11
    addText({
      x: cell.x + dx,
      y: busY + 28,
      text: cell.name,
      size: 7.5,
      anchor,
      lineHeight: 9,
    })
    if (cell.ground || cell.kind === 'sectionSwitch' || cell.kind === 'reserve') {
      addCable({
        points: [
          [cell.x, busY + 55],
          [cell.x - 18, busY + 55],
        ],
        voltage: V6,
        width: 2,
        arrow: 'none',
      })
      addDevice({
        kind: 'groundSwitch',
        x: cell.x - 18,
        y: busY + 55,
        state: 'open',
        voltage: V6,
      })
      if (cell.ground) {
        addText({
          x: cell.x + (cell.side === 'left' ? -11 : 11),
          y: busY + 50,
          text: cell.ground,
          size: 6.8,
          lineHeight: 8.5,
          anchor: cell.side === 'left' ? 'end' : 'start',
        })
      }
    }
  }
}

// Ячейки 1–4 (1 сш.)
tp6Cell({ x: 220, number: '1', kind: 'reserve', state: 'open', name: 'резерв' })
tp6Cell({
  x: 340,
  number: '2',
  kind: 'loadSwitch',
  state: 'closed',
  name: 'ЛВН КЛ 3440/4',
  ground: 'ЗН ЛВН КЛ 3440/4',
})
tp6Cell({
  x: 460,
  number: '3',
  kind: 'transformerBreaker',
  state: 'closed',
  name: 'ВН Т-1',
  ground: 'ЗН ВН Т-1',
})
tp6Cell({
  x: 580,
  number: '4',
  kind: 'sectionSwitch',
  state: 'open',
  name: 'СВН-1',
  ground: 'ЗН СВН-1',
})

// Ячейки 5–8 (2 сш.)
tp6Cell({ x: 720, number: '5', kind: 'reserve', state: 'open', name: 'резерв' })
tp6Cell({
  x: 840,
  number: '6',
  kind: 'sectionSwitch',
  state: 'closed',
  name: 'СВН-2',
  ground: 'ЗН СВН-2',
})
tp6Cell({
  x: 980,
  number: '7',
  kind: 'transformerBreaker',
  state: 'closed',
  name: 'ВН Т-2',
  ground: 'ЗН ВН Т-2',
})
tp6Cell({
  x: 1100,
  number: '8',
  kind: 'loadSwitch',
  state: 'closed',
  name: 'ЛВН КЛ 3440/14',
  ground: 'ЗН ЛВН КЛ 3440/14',
  outgoing: true,
})

// кабельная перемычка между СВН-1 и СВН-2
addCable({
  points: [
    [580, 1400],
    [580, 1428],
    [840, 1428],
    [840, 1400],
  ],
  voltage: V6,
  width: 3.5,
  arrow: 'none',
  label: ['АПвВнг', '3x(1x240/70)'],
  labelX: 710,
  labelY: 1448,
  labelSize: 8,
  labelAnchor: 'middle',
})

// Трансформаторы Т-1, Т-2
const addTransformer = (x: number, name: string) => {
  addCable({
    points: [
      [x, 1400],
      [x, 1462],
    ],
    voltage: V6,
    width: 3,
    arrow: 'none',
  })
  addText({
    x: x - 12,
    y: 1448,
    text: ['АПвПу2г', '3x(1x240/70)'],
    size: 7,
    anchor: 'end',
    lineHeight: 8.5,
  })
  addDevice({ kind: 'transformer', x, y: 1490, voltage: V6 })
  addText({ x: x + 26, y: 1476, text: name, size: 10 })
  addText({ x: x + 26, y: 1492, text: 'ТМГ-1600/6/0,4', size: 8 })
  // вывод НН
  addCable({
    points: [
      [x, 1520],
      [x, 1650],
    ],
    voltage: V04,
    width: 3,
    arrow: 'none',
  })
  // цепь собственных нужд
  addCable({
    points: [
      [x, 1532],
      [x + 150, 1532],
    ],
    voltage: V04,
    width: 2.2,
    arrow: 'none',
  })
  addText({ x: x + 16, y: 1528, text: 'АД31Т 2x(10x120)', size: 7 })
  addText({ x: x + 62, y: 1544, text: '△', size: 14, anchor: 'middle' })
  addMark({
    kind: 'rect',
    x: x + 78,
    y: 1524,
    w: 16,
    h: 16,
    stroke: '#cf0d0d',
    fill: '#cf0d0d',
    width: 1,
  })
  addMark({
    kind: 'rect',
    x: x + 112,
    y: 1524,
    w: 16,
    h: 16,
    stroke: '#cf0d0d',
    fill: '#cf0d0d',
    width: 1,
  })
  addText({ x: x + 80, y: 1518, text: 'ПИН 100А', size: 6.2, anchor: 'middle' })
  addText({ x: x + 122, y: 1518, text: '1QF1 100А', size: 6.2, anchor: 'middle' })
  addText({ x: x + 140, y: 1537, text: 'ЯСН', size: 8 })
}

addTransformer(460, 'Т-1')
addTransformer(980, 'Т-2')

// главные выключатели 0,4 кВ и ТТ
const addMainLv = (x: number, name: string) => {
  addDevice({ kind: 'breaker', x, y: 1578, state: 'closed', voltage: V04 })
  addText({ x: x + 14, y: 1568, text: name, size: 9 })
  addDevice({ kind: 'ct', x, y: 1612, voltage: V04 })
  addText({ x: x + 14, y: 1608, text: 'ТТ 3000/5', size: 8 })
}
addMainLv(460, 'АВ Т-1 3200А')
addMainLv(980, 'АВ Т-2 3200А')

// шины 0,4 кВ
addBus({ x1: 180, y1: 1650, x2: 760, y2: 1650, voltage: V04 })
addBus({ x1: 880, y1: 1650, x2: 1460, y2: 1650, voltage: V04 })
addText({ x: 230, y: 1618, text: 'РУ1-0,4кВ', size: 9 })
addText({ x: 1300, y: 1618, text: 'РУ2-0,4кВ', size: 9 })

// секционные выключатели и кабельная перемычка (АВР 0,4 кВ)
addCable({
  points: [
    [760, 1650],
    [760, 1644],
  ],
  voltage: V04,
  width: 3,
  arrow: 'none',
})
addDevice({ kind: 'sectionBreaker', x: 760, y: 1620, state: 'open', voltage: V04 })
addCable({
  points: [
    [760, 1596],
    [760, 1590],
    [880, 1590],
    [880, 1596],
  ],
  voltage: V04,
  width: 2.5,
  arrow: 'none',
})
addDevice({ kind: 'sectionBreaker', x: 880, y: 1620, state: 'closed', voltage: V04 })
addCable({
  points: [
    [880, 1644],
    [880, 1650],
  ],
  voltage: V04,
  width: 3,
  arrow: 'none',
})
addText({ x: 820, y: 1568, text: ['4ВВГнг-LS', '1x3x400'], size: 7, anchor: 'middle', lineHeight: 9 })
addDevice({ kind: 'ct', x: 820, y: 1590, voltage: V04, orientation: 'horizontal' })
addText({ x: 820, y: 1613, text: ['ТТ', '2500/5'], size: 7, anchor: 'middle', lineHeight: 8 })
addText({ x: 748, y: 1614, text: ['СР НН-1', 'CSSD 2500A'], size: 6.5, anchor: 'end', lineHeight: 8 })
addText({ x: 892, y: 1614, text: ['СР НН-2', 'CSSD 2500A'], size: 6.5, lineHeight: 8 })

// фидеры 0,4 кВ
type LvDevice = 'breaker' | 'loadSwitch'

interface LvFeeder {
  x: number
  number: string
  device: LvDevice
  state: 'open' | 'closed'
  name: string
  rating?: string
  cable?: string[]
  group?: { name: string; rating: string }[]
}

const lvFeeder = (f: LvFeeder & { busY?: number; endY?: number; labelY?: number }) => {
  const busY = f.busY ?? 1650
  const labelY = f.labelY ?? busY + 138
  addText({ x: f.x, y: busY - 10, text: f.number, size: 8, anchor: 'middle' })
  addCable({
    points: [
      [f.x, busY],
      [f.x, busY + 25],
    ],
    voltage: V04,
    width: 2.5,
    arrow: 'none',
  })
  addDevice({
    kind: f.device,
    x: f.x,
    y: busY + 40,
    state: f.state,
    voltage: V04,
    variant: 'lv',
  })
  addText({
    x: f.x + 9,
    y: busY + 55,
    text: [f.name, f.rating ?? ''],
    size: 6.8,
    rotate: -90,
    lineHeight: 8,
    anchor: 'end',
  })
  addCable({
    points: [
      [f.x, busY + 55],
      [f.x, f.endY ?? busY + 250],
    ],
    voltage: V04,
    width: 2.2,
    arrow: 'none',
  })
  addText({
    x: f.x,
    y: busY + 98,
    text: '▼',
    size: 11,
    color: '#004d00',
    anchor: 'middle',
  })

  if (f.group) {
    addCable({
      points: [
        [f.x - 48, busY + 118],
        [f.x + 48, busY + 118],
      ],
      voltage: V04,
      width: 2,
      arrow: 'none',
    })
    f.group.forEach((g, i) => {
      const gx = f.x - 48 + i * 32
      addCable({
        points: [
          [gx, busY + 118],
          [gx, busY + 140],
        ],
        voltage: V04,
        width: 1.8,
        arrow: 'none',
      })
      addDevice({
        kind: 'loadSwitch',
        x: gx,
        y: busY + 150,
        state: 'open',
        voltage: V04,
        variant: 'lv',
      })
      addText({
        x: gx + 6,
        y: labelY,
        text: ['резерв', g.name, g.rating],
        size: 6.4,
        rotate: -90,
        lineHeight: 7.2,
        anchor: 'end',
      })
    })
  } else if (f.cable) {
    addText({
      x: f.x + 7,
      y: labelY,
      text: f.cable,
      size: 6.5,
      rotate: -90,
      lineHeight: 8,
      anchor: 'end',
    })
  } else {
    addText({
      x: f.x + 7,
      y: labelY,
      text: 'Резерв',
      size: 6.8,
      rotate: -90,
      anchor: 'end',
    })
  }
}

const tp3441Ru1: LvFeeder[] = [
  {
    x: 220,
    number: '1.4',
    device: 'loadSwitch',
    state: 'open',
    name: 'ПИН-39',
    rating: '630А',
    group: [
      { name: '3QF4', rating: 'ВА 732 63А' },
      { name: '3QF3', rating: 'ВА 732 25А' },
      { name: '3QF2', rating: 'ВА 732 16А' },
      { name: '3QF1', rating: 'ВА 732 40А' },
    ],
  },
  {
    x: 310,
    number: '1',
    device: 'breaker',
    state: 'closed',
    name: 'ВА 732',
    rating: '1000А',
    cable: ['ТПП-3 Ввод-1', 'АПвБПн 4х(4х240)', 'L=215м.'],
  },
  {
    x: 400,
    number: '2',
    device: 'breaker',
    state: 'closed',
    name: 'ВА 732',
    rating: '1250А',
    cable: ['ТПП-7 Ввод-1', 'АПвБПн 4х(4х240)', 'L=280м.'],
  },
  {
    x: 490,
    number: '1.1',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '500А',
    cable: ['ТПП-5 Ввод-1', 'АПвБПн 2х(4х240)', 'L=273м.'],
  },
  {
    x: 580,
    number: '1.2',
    device: 'loadSwitch',
    state: 'open',
    name: 'ПИН-39',
    cable: ['Резерв'],
  },
  {
    x: 670,
    number: '1.3',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '315А',
    cable: ['ТПП-1 Ввод-1', 'АПвБПн 4х400', 'L=206м.'],
  },
]

const tp3441Ru2: LvFeeder[] = [
  {
    x: 920,
    number: '1',
    device: 'breaker',
    state: 'closed',
    name: 'ВА 732',
    rating: '1000А',
    cable: ['ТПП-3 Ввод-2', 'АПвБПн 4х(4х240)', 'L=219м.'],
  },
  {
    x: 1010,
    number: '2',
    device: 'breaker',
    state: 'closed',
    name: 'ВА 732',
    rating: '1250А',
    cable: ['ТПП-7 Ввод-2', 'АПвБПн 4х(4х240)', 'L=288м.'],
  },
  {
    x: 1100,
    number: '2.2',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '500А',
    cable: ['ТПП-5 Ввод-2', 'АПвБПн 2х(4х240)', 'L=278м.'],
  },
  {
    x: 1190,
    number: '2.3',
    device: 'loadSwitch',
    state: 'open',
    name: 'ПИН-39',
    cable: ['Резерв'],
  },
  {
    x: 1280,
    number: '2.4',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '315А',
    cable: ['ТПП-1 Ввод-2', 'АПвБПн 4х400', 'L=210м.'],
  },
  {
    x: 1370,
    number: '2.1',
    device: 'loadSwitch',
    state: 'open',
    name: 'ПИН-39',
    rating: '630А',
    group: [
      { name: '3QF1', rating: 'ВА 732 40А' },
      { name: '3QF2', rating: 'ВА 732 16А' },
      { name: '3QF3', rating: 'ВА 732 25А' },
      { name: '3QF4', rating: 'ВА 732 63А' },
    ],
  },
]

tp3441Ru1.forEach((f) => lvFeeder({ ...f, endY: 1935, labelY: 1852 }))
tp3441Ru2.forEach((f) => lvFeeder({ ...f, endY: 1935, labelY: 1852 }))

addBoundary({
  x1: 140,
  y1: 1842,
  x2: 1520,
  y2: 1842,
  above: 'АО "РЭС"',
  aboveX: 830,
  aboveY: 1812,
})
addText({ x: 830, y: 1872, text: 'Жилкомсервис №2', size: 7.5, color: '#d00000', anchor: 'middle', weight: 600 })
addText({ x: 830, y: 1884, text: 'Невского района', size: 7.5, color: '#d00000', anchor: 'middle', weight: 600 })

// ---------------------------------------------------------------------------
// ТП-3442
// ---------------------------------------------------------------------------

addBox({
  x: 120,
  y: 2080,
  w: 1680,
  h: 980,
  title: 'ТП-3442',
  titleX: 960,
  titleY: 2108,
  dashed: true,
})

addBus({ x1: 180, y1: 2160, x2: 680, y2: 2160, voltage: V6 })
addBus({ x1: 760, y1: 2160, x2: 1260, y2: 2160, voltage: V6 })
addText({ x: 430, y: 2126, text: '1 сш. 6кВ RM-6', size: 9, anchor: 'middle' })
addText({ x: 1010, y: 2126, text: '2 сш. 6кВ RM-6', size: 9, anchor: 'middle' })

tp6Cell({
  x: 260,
  number: '1',
  kind: 'loadSwitch',
  state: 'closed',
  name: 'ЛВН КЛ 3440/5',
  ground: 'ЗН ЛВН КЛ 3440/5',
  busY: 2160,
})
tp6Cell({
  x: 420,
  number: '2',
  kind: 'transformerBreaker',
  state: 'closed',
  name: 'ВН Т-1',
  ground: 'ЗН ВН Т-1',
  busY: 2160,
})
tp6Cell({
  x: 580,
  number: '3',
  kind: 'sectionSwitch',
  state: 'open',
  name: 'СВН-1',
  ground: 'ЗН СВН-1',
  busY: 2160,
})
tp6Cell({
  x: 840,
  number: '4',
  kind: 'sectionSwitch',
  state: 'closed',
  name: 'СВН-2',
  ground: 'ЗН СВН-2',
  busY: 2160,
})
tp6Cell({
  x: 1000,
  number: '5',
  kind: 'transformerBreaker',
  state: 'closed',
  name: 'ВН Т-2',
  ground: 'ЗН ВН Т-2',
  busY: 2160,
})
tp6Cell({
  x: 1160,
  number: '6',
  kind: 'loadSwitch',
  state: 'closed',
  name: 'ЛВН КЛ 3440/15',
  ground: 'ЗН ЛВН КЛ 3440/15',
  side: 'left',
  outgoing: true,
  busY: 2160,
})

// перемычка между СВН-1 и СВН-2
addCable({
  points: [
    [580, 2260],
    [580, 2288],
    [1000, 2288],
    [1000, 2260],
  ],
  voltage: V6,
  width: 3.5,
  arrow: 'none',
  label: ['АПвВнг', '3x(1x240/70)'],
  labelX: 790,
  labelY: 2308,
  labelSize: 8,
  labelAnchor: 'middle',
})

// трансформаторы Т-1, Т-2 и выводы 0,4 кВ
const addTransformer42 = (x: number, name: string, lvX: number) => {
  addCable({
    points: [
      [x, 2260],
      [x, 2302],
    ],
    voltage: V6,
    width: 3,
    arrow: 'none',
  })
  addText({
    x: x - 12,
    y: 2292,
    text: ['АПвПу2г', '3x(1x240/70)'],
    size: 7,
    anchor: 'end',
    lineHeight: 8.5,
  })
  addDevice({ kind: 'transformer', x, y: 2330, voltage: V6 })
  addText({ x: x + 26, y: 2316, text: name, size: 10 })
  addText({ x: x + 26, y: 2332, text: 'ТМГ-1600/6/0,4', size: 8 })
  if (lvX === x) {
    addCable({
      points: [
        [x, 2360],
        [x, 2500],
      ],
      voltage: V04,
      width: 3,
      arrow: 'none',
    })
  } else {
    addCable({
      points: [
        [x, 2360],
        [x, 2394],
        [lvX, 2394],
        [lvX, 2500],
      ],
      voltage: V04,
      width: 3,
      arrow: 'none',
    })
  }
  // цепь собственных нужд
  addCable({
    points: [
      [x, 2372],
      [x + 150, 2372],
    ],
    voltage: V04,
    width: 2.2,
    arrow: 'none',
  })
  addText({ x: x + 16, y: 2368, text: 'АД31Т 2x(10x120)', size: 7 })
  addText({ x: x + 62, y: 2384, text: '△', size: 14, anchor: 'middle' })
  addMark({
    kind: 'rect',
    x: x + 78,
    y: 2364,
    w: 16,
    h: 16,
    stroke: '#cf0d0d',
    fill: '#cf0d0d',
    width: 1,
  })
  addMark({
    kind: 'rect',
    x: x + 112,
    y: 2364,
    w: 16,
    h: 16,
    stroke: '#cf0d0d',
    fill: '#cf0d0d',
    width: 1,
  })
  addText({ x: x + 80, y: 2358, text: 'ПИН 100А', size: 6.2, anchor: 'middle' })
  addText({ x: x + 122, y: 2358, text: '1QF1 100А', size: 6.2, anchor: 'middle' })
  addText({ x: x + 140, y: 2377, text: 'ЯСН', size: 8 })
}

addTransformer42(420, 'Т-1', 420)
addTransformer42(1000, 'Т-2', 1615)

const addMainLv42 = (x: number, name: string) => {
  addDevice({ kind: 'breaker', x, y: 2418, state: 'closed', voltage: V04 })
  addText({ x: x + 14, y: 2408, text: name, size: 9 })
  addDevice({ kind: 'ct', x, y: 2448, voltage: V04 })
  addText({ x: x + 14, y: 2444, text: 'ТТ 3000/5', size: 8 })
}
addMainLv42(420, 'АВ Т-1 3200А')
addMainLv42(1615, 'АВ Т-2 3200А')

// шины 0,4 кВ
addBus({ x1: 180, y1: 2500, x2: 1000, y2: 2500, voltage: V04 })
addBus({ x1: 1080, y1: 2500, x2: 1740, y2: 2500, voltage: V04 })
addText({ x: 230, y: 2452, text: 'РУ1-0,4кВ', size: 9 })
addText({ x: 1250, y: 2452, text: 'РУ2-0,4кВ', size: 9 })

// секционные выключатели (АВР 0,4 кВ)
addCable({
  points: [
    [1000, 2500],
    [1000, 2496],
  ],
  voltage: V04,
  width: 3,
  arrow: 'none',
})
addDevice({ kind: 'sectionBreaker', x: 1000, y: 2472, state: 'open', voltage: V04 })
addCable({
  points: [
    [1000, 2448],
    [1000, 2442],
    [1080, 2442],
    [1080, 2448],
  ],
  voltage: V04,
  width: 2.5,
  arrow: 'none',
})
addDevice({ kind: 'sectionBreaker', x: 1080, y: 2472, state: 'closed', voltage: V04 })
addCable({
  points: [
    [1080, 2496],
    [1080, 2500],
  ],
  voltage: V04,
  width: 3,
  arrow: 'none',
})
addText({ x: 1040, y: 2420, text: ['4ВВГнг-LS', '1x3x400'], size: 7, anchor: 'middle', lineHeight: 9 })
addDevice({ kind: 'ct', x: 1040, y: 2442, voltage: V04, orientation: 'horizontal' })
addText({ x: 1040, y: 2465, text: ['ТТ', '2500/5'], size: 7, anchor: 'middle', lineHeight: 8 })
addText({ x: 988, y: 2466, text: ['СР НН-1', 'CSSD 2500A'], size: 6.5, anchor: 'end', lineHeight: 8 })
addText({ x: 1092, y: 2466, text: ['СР НН-2', 'CSSD 2500A'], size: 6.5, lineHeight: 8 })

// фидеры 0,4 кВ
const tp3442Ru1: LvFeeder[] = [
  {
    x: 210,
    number: '1.6',
    device: 'loadSwitch',
    state: 'open',
    name: 'ПИН-39',
    rating: '630А',
    group: [
      { name: '3QF4', rating: 'ВА 732 63А' },
      { name: '3QF3', rating: 'ВА 732 25А' },
      { name: '3QF2', rating: 'ВА 732 16А' },
      { name: '3QF1', rating: 'ВА 732 40А' },
    ],
  },
  {
    x: 300,
    number: '1',
    device: 'breaker',
    state: 'closed',
    name: 'ВА 732',
    rating: '1000А',
    cable: ['ТПП-2 Ввод-1', 'АПвБПн 5(4х240)', 'L=193м.'],
  },
  {
    x: 390,
    number: '1.1',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '315А',
    cable: ['ТПП-6 Ввод-1', 'АПвБПн 3(4х240)', 'L=274м.'],
  },
  {
    x: 480,
    number: '1.2',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '315А',
    cable: ['ТПП-4 Ввод-1', 'АПвБПн 3(4х240)', 'L=248м.'],
  },
  {
    x: 570,
    number: '1.3',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '315А',
  },
  {
    x: 660,
    number: '1.4',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '100А',
    cable: ['ТПП Обуховской об. 70', 'АПвБПн 4х70'],
  },
  {
    x: 750,
    number: '1.5',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '100А',
  },
]

const tp3442Ru2: LvFeeder[] = [
  {
    x: 1120,
    number: '2',
    device: 'breaker',
    state: 'closed',
    name: 'ВА 731',
    rating: '1000А',
    cable: ['ТПП-2 Ввод-2', 'АПвБПн 4(4х240)', 'L=178м.'],
  },
  {
    x: 1210,
    number: '2.1',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    cable: ['Резерв'],
  },
  {
    x: 1300,
    number: '2.2',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '315А',
    cable: ['ТПП-6 Ввод-2', 'АПвБПн 3(4х240)', 'L=263м.'],
  },
  {
    x: 1390,
    number: '2.3',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '315А',
    cable: ['ТПП-4 Ввод-2', 'АПвБПн 3(4х240)', 'L=228м.'],
  },
  {
    x: 1480,
    number: '2.4',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '400А',
  },
  {
    x: 1570,
    number: '2.5',
    device: 'loadSwitch',
    state: 'closed',
    name: 'ПИН-39',
    rating: '400А',
  },
  {
    x: 1660,
    number: '2.6',
    device: 'loadSwitch',
    state: 'open',
    name: 'ПИН-39',
    rating: '630А',
    group: [
      { name: '3QF1', rating: 'ВА 732 40А' },
      { name: '3QF2', rating: 'ВА 732 16А' },
      { name: '3QF3', rating: 'ВА 732 25А' },
      { name: '3QF4', rating: 'ВА 732 63А' },
    ],
  },
]

tp3442Ru1.forEach((f) => lvFeeder({ ...f, busY: 2500, endY: 2940, labelY: 2820 }))
tp3442Ru2.forEach((f) => lvFeeder({ ...f, busY: 2500, endY: 2940, labelY: 2820 }))

addBoundary({
  x1: 140,
  y1: 2810,
  x2: 1780,
  y2: 2810,
  above: 'АО "РЭС"',
  aboveX: 960,
  aboveY: 2790,
})
addText({ x: 960, y: 2850, text: 'Жилкомсервис №2', size: 7.5, color: '#d00000', anchor: 'middle', weight: 600 })
addText({ x: 960, y: 2862, text: 'Невского района', size: 7.5, color: '#d00000', anchor: 'middle', weight: 600 })

// ---------------------------------------------------------------------------
// Рамка, штамп, условные обозначения
// ---------------------------------------------------------------------------

// штамп
addMark({ kind: 'rect', x: 1500, y: 3090, w: 640, h: 250, stroke: '#111', fill: '#fff', width: 1.4 })
addMark({ kind: 'line', x: 1500, y: 3150, x2: 2140, y2: 3150, stroke: '#111', width: 1.2 })
addMark({ kind: 'line', x: 1620, y: 3150, x2: 1620, y2: 3340, stroke: '#111', width: 1.2 })
addMark({ kind: 'line', x: 1900, y: 3150, x2: 1900, y2: 3340, stroke: '#111', width: 1.2 })
addMark({ kind: 'line', x: 2040, y: 3150, x2: 2040, y2: 3340, stroke: '#111', width: 1.2 })
;[3190, 3230, 3270].forEach((y) => {
  addMark({ kind: 'line', x: 1500, y, x2: 2140, y2: y, stroke: '#111', width: 1 })
})

addText({ x: 1820, y: 3112, text: 'Однолинейная схема 6–0,4 кВ', size: 11, anchor: 'middle', weight: 600 })
addText({ x: 1820, y: 3132, text: 'РТП-3440 — ТП-3441 — ТП-3442', size: 10, anchor: 'middle' })

const stampRows = [
  ['Утверждаю', 'Главный инженер АО "РЭС"', 'Гаранн И.В.', '01.12.25'],
  ['Согласовал', 'Зам. главного инженера по ОТУ', 'Захаров С.М.', '01.12.25'],
  ['Проверил', 'Начальник ПТО', 'Тельнов А.Н.', '01.12.25'],
  ['Разработал', 'Мастер ОВБ', 'Трубников И.Б.', '01.12.25'],
]

stampRows.forEach((row, i) => {
  const y = 3182 + i * 40
  addText({ x: 1510, y, text: row[0], size: 8 })
  addText({ x: 1630, y, text: row[1], size: 7.5 })
  addText({ x: 1910, y, text: row[2], size: 8 })
  addText({ x: 2050, y, text: row[3], size: 8 })
})

// печать
addMark({ kind: 'circle', x: 1435, y: 3230, r: 48, stroke: '#1c4f9c', fill: 'none', width: 2 })
addMark({ kind: 'circle', x: 1435, y: 3230, r: 40, stroke: '#1c4f9c', fill: 'none', width: 1 })
addText({ x: 1435, y: 3238, text: 'РЭС', size: 18, color: '#1c4f9c', anchor: 'middle', weight: 700 })
addText({ x: 1435, y: 3212, text: 'ИНЖЕНЕРНЫЕ СЕТИ', size: 5.5, color: '#1c4f9c', anchor: 'middle' })

// условные обозначения
addText({ x: 160, y: 3120, text: 'Условные обозначения', size: 12, weight: 600 })
addCable({ points: [[160, 3145], [215, 3145]], voltage: V6, width: 5, arrow: 'none' })
addText({ x: 225, y: 3149, text: '6 кВ — тёмно-зелёный', size: 8 })
addCable({ points: [[430, 3145], [485, 3145]], voltage: V04, width: 5, arrow: 'none' })
addText({ x: 495, y: 3149, text: '0,4 кВ — серый/чёрный', size: 8 })

addDevice({ kind: 'breaker', x: 170, y: 3182, state: 'closed', voltage: V6, variant: 'lv' })
addText({ x: 195, y: 3186, text: 'выключатель (В, ВА)', size: 8 })
addDevice({ kind: 'loadSwitch', x: 430, y: 3182, state: 'closed', voltage: V6, variant: 'lv' })
addText({ x: 455, y: 3186, text: 'выключатель нагрузки (ЛВН, СВН, ПИН)', size: 8 })

addDevice({ kind: 'disconnector', x: 170, y: 3220, state: 'closed', voltage: V6, variant: 'lv' })
addText({ x: 195, y: 3224, text: 'разъединитель (ШР, ЛР)', size: 8 })
addDevice({ kind: 'groundSwitch', x: 430, y: 3214, state: 'open', voltage: V6, variant: 'lv' })
addText({ x: 455, y: 3224, text: 'заземляющий нож (ЗН)', size: 8 })

addDevice({ kind: 'transformer', x: 170, y: 3260, voltage: V6 })
addText({ x: 205, y: 3264, text: 'трансформатор', size: 8 })
addDevice({ kind: 'ct', x: 430, y: 3260, voltage: V6 })
addText({ x: 455, y: 3264, text: 'трансформатор тока (ТТ)', size: 8 })
addDevice({ kind: 'arrester', x: 650, y: 3260, voltage: V6 })
addText({ x: 675, y: 3264, text: 'ОПН', size: 8 })

addCable({ points: [[160, 3295], [195, 3295]], voltage: V04, width: 4, arrow: 'none' })
addText({ x: 205, y: 3299, text: 'красный — включено', size: 8, color: '#cf0d0d' })
addCable({ points: [[360, 3295], [395, 3295]], voltage: V6, width: 4, arrow: 'none' })
addText({ x: 405, y: 3299, text: 'зелёный — отключено', size: 8, color: '#139b27' })

addText({
  x: 160,
  y: 3322,
  text: 'Цвета по origins/tableColor.rtf: 6 кВ — тёмно-зелёный (ГОСТ 0:102:0),',
  size: 7,
})
addText({
  x: 160,
  y: 3334,
  text: '0,4 кВ — серый (СТО 190:190:190); в скане линии 0,4 кВ показаны чёрным.',
  size: 7,
})

// внешняя рамка листа
addMark({ kind: 'rect', x: 28, y: 18, w: 2144, h: 3324, stroke: '#111', fill: 'none', width: 1.2 })

// ---------------------------------------------------------------------------
// Итоговая сцена
// ---------------------------------------------------------------------------

export const scene: Scene = {
  width: 2200,
  height: 3360,
  boxes,
  buses,
  cables,
  devices,
  texts,
  boundaries,
  marks,
}
