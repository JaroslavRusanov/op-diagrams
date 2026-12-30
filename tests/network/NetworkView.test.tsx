import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import NetworkView from '../../src/network/NetworkView'

describe('network voltage formatting', () => {
  it('formats displayed voltage classes without changing filter values', () => {
    const html = renderToStaticMarkup(<NetworkView />)
    expect(html).toContain('10 / 0,4 кВ')
    expect(html).toContain('value="0.4">0,4 кВ')
    expect(html).toContain('Участок 6/10 кВ')
    expect(html).not.toContain('{{')
  })
})
