import { symbols } from './Symbols'

export default function SymbolPalette() {
  return (
    <aside className="symbol-palette" aria-label="Каталог условных графических обозначений">
      <h2>Образцы УГО</h2>
      <p>Эскизы по перечню таблицы Б.1: геометрия требует сверки с ГОСТ. Добавление на поле пока не реализовано.</p>
      <ol className="symbol-list">
        {symbols.map(({ name, Component }, index) => (
          <li key={name}>
            <svg viewBox="0 0 100 100" aria-hidden="true"><Component /></svg>
            <span>{index + 1}. {name}</span>
          </li>
        ))}
      </ol>
    </aside>
  )
}
