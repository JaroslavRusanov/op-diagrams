import { useRef } from 'react'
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
  const fileRef = useRef<HTMLInputElement>(null)
  return <div className="palette">
    <button type="button" aria-pressed={props.mode === 'select' && !props.placing} onClick={props.onSelect}>Выбор</button>
    <button type="button" aria-pressed={props.mode === 'connect'} onClick={props.onConnect}>Связать</button>
    <button type="button" disabled={!props.canUndo} onClick={props.onUndo}>Отменить</button>
    <button type="button" disabled={!props.canRedo} onClick={props.onRedo}>Повторить</button>
    <button type="button" onClick={props.onSave}>Сохранить JSON</button>
    <button type="button" onClick={() => fileRef.current?.click()}>Открыть JSON</button>
    <button type="button" disabled={!props.canReset} onClick={props.onReset}>Сбросить черновик</button>
    <button type="button" aria-label="Уменьшить масштаб" onClick={() => props.onZoom(clampZoom(props.zoom / 1.25))}>−</button>
    <span className="editor-zoom" aria-live="polite">{Math.round(props.zoom * 100)}%</span>
    <button type="button" aria-label="Увеличить масштаб" onClick={() => props.onZoom(clampZoom(props.zoom * 1.25))}>+</button>
    <button type="button" onClick={() => props.onZoom(1)}>100%</button>
    <button type="button" onClick={props.onFit}>Вся схема</button>
    <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={event => {
      const file = event.target.files?.[0]
      if (file) props.onImport(file)
      event.target.value = ''
    }} />
  </div>
}
