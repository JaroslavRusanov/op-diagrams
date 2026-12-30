import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { DeviceLayer } from '../../src/editor/DeviceLayer'
import type { Device } from '../../src/editor/model'

const props = {
  selectedId: null, selectedIds: [], mode: 'connect' as const, zoom: 1, editing: null, editingTap: null,
  onDevicePointerDown: () => {}, onResizePointerDown: () => {}, onResizeKeyDown: () => {}, onPortPointerDown: () => {},
  onLabelDoubleClick: () => {}, onEditingChange: () => {}, onEditingCommit: () => {}, onEditingCancel: () => {},
  onTapEditingChange: () => {}, onTapEditingCommit: () => {}, onTapEditingCancel: () => {},
}
const base = { name: '', voltageKv: 10 as const, position: { x: 1, y: 2 } }

describe('editor device layer', () => {
  it('renders only the electrical ports provided by each device', () => {
    const devices: Device[] = [
      { ...base, id: 'earth', kind: 'earthingSwitch', normalPosition: 'open' },
      { ...base, id: 'ct', kind: 'currentTransformer' },
      { ...base, id: 'vt', kind: 'voltageTransformer', name: 'ТН\n1' },
    ]
    const html = renderToStaticMarkup(<svg><DeviceLayer {...props} devices={devices} /></svg>)
    expect(html.match(/class="editor-port"/g)).toHaveLength(5)
    expect(html).toContain('data-device-id="earth"')
    expect(html).toContain('Заземляющий разъединитель: нормальное положение отключён')
    expect(html).toContain('text-anchor="middle" dominant-baseline="hanging"')
    expect(html).toContain('<tspan x="10" dy="16">1</tspan>')
  })

  it('renders handles at both ends only for the selected bus', () => {
    const devices: Device[] = [{ ...base, id: 'bus', kind: 'busbar', length: 10, taps: [] }]
    const render = (selectedId: string | null) =>
      renderToStaticMarkup(<svg><DeviceLayer {...props} mode="select" selectedId={selectedId} devices={devices} /></svg>)
    expect(render('bus')).toContain('aria-label="Изменить левый край шины"')
    expect(render('bus')).toContain('aria-label="Изменить правый край шины"')
    expect(render(null)).not.toContain('aria-label="Изменить левый край шины"')
    expect(render(null)).not.toContain('aria-label="Изменить правый край шины"')
  })

  it('renders the tap number above and to the right of the point', () => {
    const devices: Device[] = [{ ...base, id: 'bus', kind: 'busbar', length: 10,
      taps: [{ id: 'tap', offset: 3, number: '1А' }] }]
    const html = renderToStaticMarkup(<svg><DeviceLayer {...props} mode="select" devices={devices} /></svg>)
    expect(html).toContain('<text x="46" y="10"')
    expect(html).toContain('>1А</text>')
  })

  it('places overlapping tap numbers on separate rows', () => {
    const devices: Device[] = [{ ...base, id: 'bus', kind: 'busbar', length: 10,
      taps: [{ id: 'a', offset: 3, number: '123' }, { id: 'b', offset: 4, number: '456' }] }]
    const html = renderToStaticMarkup(<svg><DeviceLayer {...props} mode="select" devices={devices} /></svg>)
    expect(html).toContain('<text x="46" y="10"')
    expect(html).toContain('<text x="56" y="-6"')
  })
})
