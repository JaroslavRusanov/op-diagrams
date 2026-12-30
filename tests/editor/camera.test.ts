import { describe, expect, it } from 'vitest'
import { fitCamera, initialCamera, panCamera, zoomCamera } from '../../src/editor/camera'

describe('editor camera', () => {
  it('keeps the anchor under the cursor at all zoom levels', () => {
    const camera = { x: -300, y: 120, zoom: 2 }
    const anchor = { x: 25, y: 360 }
    const next = zoomCamera(camera, anchor, 0.5)
    expect((anchor.x - next.x) * next.zoom).toBe((anchor.x - camera.x) * camera.zoom)
    expect((anchor.y - next.y) * next.zoom).toBe((anchor.y - camera.y) * camera.zoom)
    expect(zoomCamera(next, anchor, 2)).toEqual(camera)
  })

  it('pans in screen pixels and fits negative and positive bounds', () => {
    expect(panCamera({ x: 10, y: 20, zoom: 2 }, { x: 40, y: -20 })).toEqual({ x: -10, y: 30, zoom: 2 })
    const size = { width: 800, height: 600 }
    const bounds = { x: -400, y: -200, width: 1700, height: 800 }
    const camera = fitCamera(bounds, size)
    expect(bounds.x).toBeGreaterThan(camera.x)
    expect(bounds.y).toBeGreaterThan(camera.y)
    expect(bounds.x + bounds.width).toBeLessThan(camera.x + size.width / camera.zoom)
    expect(bounds.y + bounds.height).toBeLessThan(camera.y + size.height / camera.zoom)
    expect(fitCamera(null, size)).toEqual(initialCamera)
  })

  it('fits a document spanning the full permitted coordinate range', () => {
    const size = { width: 800, height: 350 }
    const bounds = { x: -100000, y: -100000, width: 200000, height: 200000 }
    const camera = fitCamera(bounds, size)
    expect(camera.zoom).toBeLessThan(0.01)
    expect(bounds.x + bounds.width).toBeLessThan(camera.x + size.width / camera.zoom)
    expect(bounds.y + bounds.height).toBeLessThan(camera.y + size.height / camera.zoom)
    expect(bounds.x).toBeGreaterThan(camera.x)
    expect(bounds.y).toBeGreaterThan(camera.y)
  })
})
