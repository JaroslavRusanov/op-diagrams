import { useState } from 'react'
import type { CSSProperties } from 'react'
import { symbols } from './symbolCatalog'
import { voltageColors, voltages } from '../editor/voltage'
import type { Voltage } from '../editor/voltage'
import { paletteSections } from '../editor/palette'
import type { PaletteSelection } from '../editor/palette'

export default function SymbolPalette({ onAdd }: { onAdd: (selection: PaletteSelection) => void }) {
  const [voltage, setVoltage] = useState<Voltage>(110)
  return (
    <aside className="symbol-palette" aria-label="Каталог условных графических обозначений">
      <h2>Образцы УГО</h2>
      <p>Выберите класс напряжения. Перетащите образец на поле или нажмите на него. Геометрия требует проверки специалистом.</p>
      <div className="symbol-tabs" role="group" aria-label="Класс напряжения">
        {voltages.map(value => <button key={value} type="button" aria-pressed={voltage === value}
          onClick={() => setVoltage(value)}>{String(value).replace('.', ',')} кВ</button>)}
      </div>
      {(voltage === 10 || voltage === 6) && <p>Трансформатор: {voltage}/0,4 кВ.</p>}
      <ol className="symbol-list">
        {paletteSections[voltage].map(({ kind, index }) => {
          const { name, Component } = symbols[index]
          const selection = { kind, voltageKv: voltage }
          return <li key={kind}>
            <button type="button" className="symbol-button" draggable
              onDragStart={event => {
                event.dataTransfer.setData('application/x-scheme-device', JSON.stringify(selection))
                event.dataTransfer.effectAllowed = 'copy'
              }}
              onClick={() => onAdd(selection)}>
              <svg viewBox="0 0 100 100" aria-hidden="true"
                style={{ '--symbol-primary': voltageColors[voltage] } as CSSProperties}><Component /></svg>
              <span>{name}</span>
            </button>
          </li>
        })}
      </ol>
    </aside>
  )
}
