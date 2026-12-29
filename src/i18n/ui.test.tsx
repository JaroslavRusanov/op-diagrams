import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import SymbolPalette from '../fragment/SymbolPalette'
import { EditorToolbar } from '../editor/EditorToolbar'
import { EditorMessages } from '../editor/EditorMessages'

const noop = () => {}

describe('localized UI', () => {
  it('renders localized palette labels without raw keys', () => {
    const html = renderToStaticMarkup(<SymbolPalette onAdd={noop} />)
    expect(html).toContain('Образцы УГО')
    expect(html).toContain('110 кВ')
    expect(html).toContain('0,4 кВ')
    expect(html).toContain('Для трансформатора нижняя обмотка по умолчанию 0,4 кВ; её класс можно изменить в свойствах.')
    expect(html).not.toContain('palette:')
    expect(html).not.toContain('symbols.')
    expect(html).not.toContain('devices.')
  })

  it('renders localized toolbar labels and zoom percentage', () => {
    const html = renderToStaticMarkup(<EditorToolbar mode="select" placing={false}
      canUndo={false} canRedo={false} canReset={false} zoom={1.5}
      onSelect={noop} onConnect={noop} onUndo={noop} onRedo={noop} onSave={noop}
      onImport={noop} onReset={noop} onZoom={noop} onFit={noop} />)
    expect(html).toContain('Сохранить JSON')
    expect(html).toContain('Вся схема')
    expect(html).toContain('150%')
    expect(html).not.toContain('toolbar.')
    expect(html).not.toContain('editor:')
  })

  it('renders localized messages and pluralized selection count', () => {
    const html = renderToStaticMarkup(<EditorMessages status="empty" validationError={null}
      discardInvalid={noop} placement={false} mode="select" pending={null} previewing={false}
      nearbyCount={0} candidateIssue={null} targetAvailable={false} incomplete={false}
      unresolved={false} blockedRoutes="" manualRoutes="" selectedCount={2} error="" />)
    expect(html).toContain('Изменения будут сохраняться в этой вкладке.')
    expect(html).toContain('Выбрано элементов: 2.')
    expect(html).not.toContain('messages.')
    expect(html).not.toContain('editor:')
  })
})
