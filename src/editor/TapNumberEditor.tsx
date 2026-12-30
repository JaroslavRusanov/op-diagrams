import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { MAX_TAP_NUMBER_LENGTH } from './model'

export function TapNumberEditor({ x, y, value, onChange, onCommit, onCancel }: {
  x: number; y: number; value: string
  onChange: (value: string) => void; onCommit: () => void; onCancel: () => void
}) {
  const { t } = useTranslation('editor')
  const finished = useRef(false)
  const finish = (commit: boolean) => {
    if (finished.current) return
    finished.current = true
    if (commit) onCommit()
    else onCancel()
  }
  return <foreignObject x={x + 6} y={y - 48} width="160" height="28"
    onPointerDown={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
    <input autoFocus aria-label={t('device.tapNumberEditor')} maxLength={MAX_TAP_NUMBER_LENGTH}
      style={{ width: '100%', boxSizing: 'border-box' }}
      value={value} onChange={event => onChange(event.target.value)} onBlur={() => finish(true)}
      onKeyDown={event => {
        if (event.key === 'Enter') { event.preventDefault(); finish(true) }
        else if (event.key === 'Escape') { event.preventDefault(); finish(false) }
      }} />
  </foreignObject>
}
