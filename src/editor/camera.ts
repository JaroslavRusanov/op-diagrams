export type Camera = { x: number; y: number; zoom: number }
export type Size = { width: number; height: number }
export type Bounds = { x: number; y: number; width: number; height: number }

export const initialCamera: Camera = { x: 0, y: 0, zoom: 1 }
export const MIN_ZOOM = 0.0001
export const MAX_ZOOM = 4
export const clampZoom = (value: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value))

export function zoomCamera(camera: Camera, anchor: { x: number; y: number }, nextZoom: number): Camera {
  const zoom = clampZoom(nextZoom)
  const ratio = camera.zoom / zoom
  return { x: anchor.x - (anchor.x - camera.x) * ratio, y: anchor.y - (anchor.y - camera.y) * ratio, zoom }
}

export function panCamera(camera: Camera, delta: { x: number; y: number }): Camera {
  return { ...camera, x: camera.x - delta.x / camera.zoom, y: camera.y - delta.y / camera.zoom }
}

export function fitCamera(bounds: Bounds | null, size: Size, margin = 30): Camera {
  if (!bounds || size.width <= 0 || size.height <= 0) return initialCamera
  const width = Math.max(bounds.width, 1)
  const height = Math.max(bounds.height, 1)
  const zoom = clampZoom(Math.min(
    Math.max(1, size.width - margin * 2) / width,
    Math.max(1, size.height - margin * 2) / height,
  ))
  return {
    x: bounds.x + width / 2 - size.width / zoom / 2,
    y: bounds.y + height / 2 - size.height / zoom / 2,
    zoom,
  }
}
