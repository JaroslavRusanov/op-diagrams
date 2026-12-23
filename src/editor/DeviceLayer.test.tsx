import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { DeviceLayer } from './DeviceLayer'
import type { Device } from './model'

const props = {
  selectedId: null, selectedIds: [], mode: 'connect' as const, zoom: 1, editing: null,
  onDevicePointerDown: () => {}, onResizePointerDown: () => {}, onPortPointerDown: () => {},
  onLabelDoubleClick: () => {}, onEditingChange: () => {}, onEditingCommit: () => {}, onEditingCancel: () => {},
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
    expect(html.match(/class="editor-port"/g)).toHaveLength(4)
    expect(html).toContain('data-device-id="earth"')
    expect(html).toContain('Заземляющий разъединитель: нормальное положение отключён')
    expect(html).toContain('text-anchor="middle" dominant-baseline="hanging"')
    expect(html).toContain('<tspan x="10" dy="16">1</tspan>')
  })

  it('renders the bus resize handle only for the selected bus', () => {
    const devices: Device[] = [{ ...base, id: 'bus', kind: 'busbar', length: 10, taps: [] }]
    const render = (selectedId: string | null) =>
      renderToStaticMarkup(<svg><DeviceLayer {...props} mode="select" selectedId={selectedId} devices={devices} /></svg>)
    expect(render('bus')).toContain('aria-label="Изменить длину шины"')
    expect(render(null)).not.toContain('aria-label="Изменить длину шины"')
  })
})
