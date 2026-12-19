import { symbols } from './Symbols'

export type PaletteKind = 'busbar' | 'breaker' | 'transformer' | 'disconnector' |
  'automaticBreaker' | 'carriage' | 'carriage-repair' | 'carriage-test' | 'earthingSwitch' | 'separator'
const available: Record<number, PaletteKind> = {
  0: 'busbar', 5: 'transformer', 24: 'breaker',
  26: 'carriage', 28: 'carriage-repair', 29: 'carriage-test',
  30: 'disconnector', 32: 'earthingSwitch', 35: 'separator', 37: 'automaticBreaker',
}
const preferred = [0, 24, 25, 26, 27, 28, 29, 37, 38, 30, 31, 32, 35, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]
const hidden = new Set([25, 27, 31, 33, 34, 36, 38])
const order = [...preferred, ...symbols.map((_, index) => index).filter(index => !preferred.includes(index))].filter(index => !hidden.has(index))

export default function SymbolPalette({ onAdd }: { onAdd: (kind: PaletteKind) => void }) {
  return (
    <aside className="symbol-palette" aria-label="Каталог условных графических обозначений">
      <h2>Образцы УГО</h2>
      <p>Перетащите доступный образец на поле или нажмите на него. Геометрия требует проверки специалистом.</p>
      <ol className="symbol-list">
        {order.map(index => {
          const { name, Component } = symbols[index]
          return (
          <li key={name}>
            {available[index] ? (
              <button type="button" className="symbol-button" draggable
                onDragStart={event => { event.dataTransfer.setData('application/x-scheme-device', available[index]); event.dataTransfer.effectAllowed = 'copy' }}
                onClick={() => onAdd(available[index])}>
                <svg viewBox="0 0 100 100" aria-hidden="true"><Component /></svg>
                <span>{index + 1}. {name}</span>
              </button>
            ) : <>
              <svg viewBox="0 0 100 100" aria-hidden="true"><Component /></svg>
              <span>{index + 1}. {name}</span>
            </>}
          </li>
        )})}
      </ol>
    </aside>
  )
}
