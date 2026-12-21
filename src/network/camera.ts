export type CameraPoint = { x: number; y: number };
export type CameraSize = { width: number; height: number };

export const MIN_ZOOM = 0.01;
export const MAX_ZOOM = 3;

export function clampZoom(value: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));
}

export function zoomAround(scroll: CameraPoint, anchor: CameraPoint, from: number, to: number): CameraPoint {
  const ratio = to / from;
  return {
    x: (scroll.x + anchor.x) * ratio - anchor.x,
    y: (scroll.y + anchor.y) * ratio - anchor.y,
  };
}

export function fitZoom(viewport: CameraSize, content: CameraSize, margin = 10): number {
  if (viewport.width <= 0 || viewport.height <= 0 || content.width <= 0 || content.height <= 0) return 1;
  return clampZoom(Math.min(
    Math.max(1, viewport.width - 2 * margin) / content.width,
    Math.max(1, viewport.height - 2 * margin) / content.height,
  ));
}
