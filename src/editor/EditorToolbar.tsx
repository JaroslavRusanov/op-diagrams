import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { formatNumber } from '../i18n/format'
import { clampZoom } from './camera'

type Props = {
  mode: 'select' | 'connect'
  placing: boolean
  canUndo: boolean
  canRedo: boolean
  canReset: boolean
  zoom: number
  onSelect: () => void
  onConnect: () => void
  onUndo: () => void
  onRedo: () => void
  onSave: () => void
  onImport: (file: File) => void
  onReset: () => void
  onZoom: (zoom: number) => void
  onFit: () => void
}

export function EditorToolbar(props: Props) {
  const { t } = useTranslation('editor')
  const { t: tCommon } = useTranslation('common')
  const fileRef = useRef<HTMLInputElement>(null)
  return <div className="palette">
    <button type="button" aria-pressed={props.mode === 'select' && !props.placing} onClick={props.onSelect}>{t('toolbar.select')}</button>
    <button type="button" aria-pressed={props.mode === 'connect'} onClick={props.onConnect}>{t('toolbar.connect')}</button>
    <button type="button" disabled={!props.canUndo} onClick={props.onUndo}>{t('toolbar.undo')}</button>
    <button type="button" disabled={!props.canRedo} onClick={props.onRedo}>{t('toolbar.redo')}</button>
    <button type="button" onClick={props.onSave}>{t('toolbar.save')}</button>
    <button type="button" onClick={() => fileRef.current?.click()}>{t('toolbar.import')}</button>
    <button type="button" disabled={!props.canReset} onClick={props.onReset}>{t('toolbar.reset')}</button>
    <button type="button" aria-label={t('toolbar.zoomOut')} onClick={() => props.onZoom(clampZoom(props.zoom / 1.25))}>−</button>
    <span className="editor-zoom" aria-live="polite">{t('toolbar.zoomPercent', { percent: formatNumber(Math.round(props.zoom * 100)), unit: tCommon('units.percent') })}</span>
    <button type="button" aria-label={t('toolbar.zoomIn')} onClick={() => props.onZoom(clampZoom(props.zoom * 1.25))}>+</button>
    <button type="button" onClick={() => props.onZoom(1)}>{t('toolbar.actualSize')}</button>
    <button type="button" onClick={props.onFit}>{t('toolbar.fit')}</button>
    <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={event => {
      const file = event.target.files?.[0]
      if (file) props.onImport(file)
      event.target.value = ''
    }} />
  </div>
}
