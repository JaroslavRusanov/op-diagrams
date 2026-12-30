import { describe, expect, it, vi } from 'vitest'
import { guardOrigins } from '../vite.config'

describe('origin file protection', () => {
  it.each(['/origins/private/example.json', '/@fs/project/origins/private/example.json', '/%6frigins/example', '/origins%2fexample'])(
    'blocks %s', (url) => {
      const response = { statusCode: 200, end: vi.fn() }
      const next = vi.fn()
      guardOrigins({ url }, response, next)
      expect(response.statusCode).toBe(403)
      expect(response.end).toHaveBeenCalledOnce()
      expect(next).not.toHaveBeenCalled()
    },
  )

  it('passes unrelated paths and rejects malformed encoding', () => {
    const response = { statusCode: 200, end: vi.fn() }
    const next = vi.fn()
    guardOrigins({ url: '/src/main.ts' }, response, next)
    expect(next).toHaveBeenCalledOnce()
    guardOrigins({ url: '/%zz' }, response, next)
    expect(response.statusCode).toBe(400)
    expect(response.end).toHaveBeenCalledOnce()
  })
})
