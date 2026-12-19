import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { DeviceGlyph } from './DeviceGlyph'
import type { Device } from './model'

const device: Device = {
  id: 'a', name: '', kind: 'breaker', voltageKv: 10,
  position: { x: 0, y: 0 }, normalPosition: 'closed',
}

describe('device position indicator', () => {
  it('distinguishes known and unknown positions without assigning a state to unknown', () => {
    const render = (position: 'open' | 'closed' | 'unknown') =>
      renderToStaticMarkup(<svg><DeviceGlyph device={device} position={position} /></svg>)
    expect(render('open')).toContain('stroke="#008000"')
    expect(render('closed')).toContain('stroke="#d50000"')
    const unknown = render('unknown')
    expect(unknown).not.toContain('>?</text>')
    expect(unknown).not.toContain('stroke="#008000"')
    expect(unknown).not.toContain('stroke="#d50000"')
  })

  it('can show the normal position in grey without asserting an operational state', () => {
    const render = (normalPosition: 'open' | 'closed') => renderToStaticMarkup(
      <svg><DeviceGlyph device={{ ...device, normalPosition }} position="unknown" showNormalWhenUnknown /></svg>,
    )
    expect(render('open')).toContain('d="M40 50H60" stroke="#64748b"')
    expect(render('closed')).toContain('d="M50 40V60" stroke="#64748b"')
    expect(render('closed')).not.toContain('>?</text>')
    expect(render('closed')).not.toContain('stroke="#d50000"')
  })

  it('marks a known deviation only when requested', () => {
    const render = (position: 'open' | 'closed', showDeviation: boolean) =>
      renderToStaticMarkup(<svg><DeviceGlyph device={device} position={position} showDeviation={showDeviation} /></svg>)
    expect(render('open', true)).toContain('>?</text>')
    expect(render('closed', true)).not.toContain('>?</text>')
    expect(render('open', false)).not.toContain('>?</text>')
  })
})
