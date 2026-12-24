import type { ComponentPropsWithoutRef, RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { Camera, Size } from './camera'

type Props = ComponentPropsWithoutRef<'svg'> & {
  svgRef: RefObject<SVGSVGElement | null>
  camera: Camera
  size: Size
}

export function EditorCanvas({ svgRef, camera, size, children, ...handlers }: Props) {
  const { t } = useTranslation('editor')
  return <svg ref={svgRef} className="editor-canvas"
    viewBox={`${camera.x} ${camera.y} ${size.width / camera.zoom} ${size.height / camera.zoom}`}
    tabIndex={0} aria-label={t('canvas.label')} {...handlers}>
    <defs><pattern id="editor-grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#e8edf3" strokeWidth="0.5" /></pattern></defs>
    <rect x={camera.x} y={camera.y} width={size.width / camera.zoom} height={size.height / camera.zoom} fill="url(#editor-grid)" pointerEvents="none" />
    {children}
  </svg>
}
