import type { DraftStore } from './draft'
import type { PortRef } from './model'

type Props = {
  status: DraftStore['status']
  validationError: string | null
  discardInvalid: () => void
  placement: boolean
  mode: 'select' | 'connect'
  pending: PortRef | null
  previewing: boolean
  nearbyCount: number
  candidateIssue: string | null
  targetAvailable: boolean
  incomplete: boolean
  unresolved: boolean
  selectedCount: number
  error: string
}

export function EditorMessages(props: Props) {
  const { status, validationError, discardInvalid, placement, mode, pending, previewing,
    nearbyCount, candidateIssue, targetAvailable, incomplete, unresolved, selectedCount, error } = props
  return <>
    <p className={status === 'saved' || status === 'empty' ? 'editor-hint' : 'editor-error'} role="status">
      {status === 'saved' ? 'Черновик сохранён в этой вкладке. Для хранения после её закрытия выгрузите JSON.' :
        status === 'empty' ? 'Изменения будут сохраняться в этой вкладке.' :
        status === 'invalid' ? 'Сохранённый черновик повреждён или имеет неизвестный формат. Он не перезаписывается; текущие правки доступны только в памяти.' :
        status === 'unreadable' ? 'Не удалось прочитать черновик. Он не перезаписывается; текущие правки доступны только в памяти.' :
        'Не удалось сохранить черновик: после перезагрузки последние правки могут потеряться. Выгрузите JSON.'}
    </p>
    {(status === 'invalid' || status === 'unreadable') && <button type="button" onClick={() => {
      if (window.confirm('Заменить существующий черновик текущей схемой? Это действие нельзя отменить.')) discardInvalid()
    }}>Заменить недоступный черновик</button>}
    {validationError && <p className="editor-error" role="alert">{validationError}</p>}
    <p className="editor-hint">{placement ? 'Выберите положение на поле или переместите стрелками; Enter подтверждает, Esc отменяет.' : mode === 'connect' ? (pending ? 'Выберите второй вывод. Esc отменяет соединение.' : 'Выберите два вывода или перетащите линию от вывода к другому выводу или шине.') : 'Выберите линию, затем перетащите её сегмент. Двойной щелчок по элементу открывает свойства; по подписи — редактирование.'}</p>
    {mode === 'connect' && <p className="editor-hint" role="status" style={{ minHeight: '1.4em' }}>
      {previewing ? nearbyCount > 1 ? 'Рядом несколько выводов: разнесите их.' :
        candidateIssue || (targetAvailable ? 'Допустимый вывод: нажмите или отпустите для соединения.' : '') : ''}
    </p>}
    <p className="editor-warning">Учебный редактор: УГО требуют проверки специалистом; не использовать для оперативных переключений.</p>
    {incomplete ? <p className="editor-warning">Проверка пересечений линий неполная: превышен лимит сегментов или результатов. Проверьте схему вручную.</p> :
      unresolved && <p className="editor-warning">Обнаружены неоднозначные пересечения или наложения линий. Они не создают электрическую связь; проверьте выделенные места вручную.</p>}
    <p className="editor-hint">Рамка слева направо выделяет элементы целиком, справа налево — пересечённые. Средняя кнопка или пробел с перетаскиванием — панорама; двойной щелчок по пустому месту — вся схема; Ctrl/⌘ + колесо — масштаб.</p>
    {selectedCount > 0 && <p className="editor-hint" role="status">Выбрано элементов: {selectedCount}. Перетащите любой выбранный элемент для перемещения группы.</p>}
    <p className="editor-hint">Нормальное положение изменяется в свойствах: красный — включён, зелёный — отключён. Цвета — экранная индикация, не оформление по ГОСТ.</p>
    <p className="editor-hint">В наименовании Enter переносит строку; при редактировании на поле Ctrl/⌘+Enter сохраняет, Esc отменяет.</p>
    {error && <p className="editor-error" role="alert">{error}</p>}
  </>
}
