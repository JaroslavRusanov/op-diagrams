import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LabelLines } from '../../src/editor/LabelLines'
import { labelLines } from '../../src/editor/labelText'
import { emptyDocument, parseDocument } from '../../src/editor/model'
import { applyDeviceProperties } from '../../src/editor/properties'

describe('multiline device labels', () => {
  it('renders explicit line breaks, including empty lines', () => {
    expect(labelLines('ТП\r\n\nВвод')).toEqual(['ТП', '', 'Ввод'])
    const markup = renderToStaticMarkup(<svg><text><LabelLines x={50} value={'ТП\n\nВвод'} /></text></svg>)
    expect(markup).toContain('<tspan x="50" dy="0">ТП</tspan>')
    expect(markup).toContain('<tspan x="50" dy="16">\u200b</tspan>')
    expect(markup).toContain('<tspan x="50" dy="16">Ввод</tspan>')
  })

  it('preserves newlines and enforces the name length limit in JSON', () => {
    const device = { id: 'a', name: '', kind: 'breaker' as const, voltageKv: 10 as const,
      position: { x: 0, y: 0 }, normalPosition: 'closed' as const }
    const changed = applyDeviceProperties(device, { name: 'ТП\nВвод 1', normalPosition: 'closed' })
    const doc = { ...emptyDocument(), devices: [changed] }
    expect(parseDocument(JSON.parse(JSON.stringify(doc))).devices[0].name).toBe('ТП\nВвод 1')
    expect(() => applyDeviceProperties(device, { name: `${'a'.repeat(200)}\n`, normalPosition: 'closed' })).toThrow()
  })
})
