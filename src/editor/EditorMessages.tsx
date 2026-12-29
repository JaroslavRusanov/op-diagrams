import { useTranslation } from 'react-i18next'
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
  blockedRoutes: string
  manualRoutes: string
  selectedCount: number
  error: string
}

export function EditorMessages(props: Props) {
  const { t } = useTranslation('editor')
  const { status, validationError, discardInvalid, placement, mode, pending, previewing,
    nearbyCount, candidateIssue, targetAvailable, incomplete, unresolved, blockedRoutes, manualRoutes, selectedCount, error } = props
  const statusKey = status === 'saved' ? 'messages.status.saved' :
    status === 'empty' ? 'messages.status.empty' :
    status === 'invalid' ? 'messages.status.invalid' :
    status === 'unreadable' ? 'messages.status.unreadable' :
    'messages.status.unavailable'
  return <>
    <p className={status === 'saved' || status === 'empty' ? 'editor-hint' : 'editor-error'} role="status">
      {t(statusKey)}
    </p>
    {(status === 'invalid' || status === 'unreadable') && <button type="button" onClick={() => {
      if (window.confirm(t('messages.confirmReplaceUnavailable'))) discardInvalid()
    }}>{t('messages.replaceUnavailable')}</button>}
    {validationError && <p className="editor-error" role="alert">{validationError}</p>}
    <p className="editor-hint">{placement ? t('messages.hint.placement') : mode === 'connect' ? (pending ? t('messages.hint.connectPending') : t('messages.hint.connect')) : t('messages.hint.select')}</p>
    {mode === 'connect' && <p className="editor-hint" role="status" style={{ minHeight: '1.4em' }}>
      {previewing ? nearbyCount > 1 ? t('messages.hint.previewNearby') :
        candidateIssue || (targetAvailable ? t('messages.hint.previewTarget') : '') : ''}
    </p>}
    <p className="editor-warning">{t('messages.warning')}</p>
    {incomplete ? <p className="editor-warning">{t('messages.incomplete')}</p> :
      unresolved && <p className="editor-warning">{t('messages.unresolved')}</p>}
    {blockedRoutes && <p className="editor-error" role="alert">{t('messages.routeBlocked', { names: blockedRoutes })}</p>}
    {manualRoutes && <p className="editor-warning" role="alert">{t('messages.routeManual', { names: manualRoutes })}</p>}
    <p className="editor-hint">{t('messages.hint.marquee')}</p>
    {selectedCount > 0 && <p className="editor-hint" role="status">{t('messages.selected', { count: selectedCount })}</p>}
    <p className="editor-hint">{t('messages.hint.normalPosition')}</p>
    <p className="editor-hint">{t('messages.hint.labelEditing')}</p>
    {error && <p className="editor-error" role="alert">{error}</p>}
  </>
}
