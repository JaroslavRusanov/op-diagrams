import { useState } from 'react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { formatNumber } from '../i18n/format'
import { symbols } from './symbolCatalog'
import { voltageColors, voltages } from '../editor/voltage'
import type { Voltage } from '../editor/voltage'
import { PALETTE_MIME, paletteEntries, type PaletteSelection } from '../editor/palette'

export default function SymbolPalette({ onAdd }: { onAdd: (selection: PaletteSelection) => void }) {
  const { t } = useTranslation('palette')
  const { t: tCommon } = useTranslation('common')
  const voltageUnit = tCommon('units.kv')
  const [voltage, setVoltage] = useState<Voltage>(110)
  return (
    <aside className="symbol-palette" aria-label={t('asideLabel')}>
      <h2>{t('title')}</h2>
      <p>{t('description')}</p>
      <div className="symbol-tabs" role="group" aria-label={t('voltageGroupLabel')}>
        {voltages.map(value => <button key={value} type="button" aria-pressed={voltage === value}
          onClick={() => setVoltage(value)}>{t('voltageOption', { value: formatNumber(value), unit: voltageUnit })}</button>)}
      </div>
      <p>{t('transformerNote', { voltage: `${formatNumber(0.4)} ${voltageUnit}` })}</p>
      <ol className="symbol-list">
        {paletteEntries.map(({ kind, index }) => {
          const { nameKey, Component } = symbols[index]
          const selection = { kind, voltageKv: voltage }
          return <li key={kind}>
            <button type="button" className="symbol-button" draggable
              onDragStart={event => {
                event.dataTransfer.setData(PALETTE_MIME, JSON.stringify(selection))
                event.dataTransfer.effectAllowed = 'copy'
              }}
              onClick={() => onAdd(selection)}>
              <svg viewBox="0 0 100 100" aria-hidden="true"
                style={{ '--symbol-primary': voltageColors[voltage] } as CSSProperties}><Component /></svg>
              <span>{t(nameKey)}</span>
            </button>
          </li>
        })}
      </ol>
    </aside>
  )
}
