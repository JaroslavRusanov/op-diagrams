// Панель выбранного аппарата: состояние, оперативные действия по роли,
// заземление, положение АВР и заметки. Все действия делегируются в Zustand-
// стор, который сам проверяет права через can(); кнопки для роли без прав
// не показываются.

import { useMemo, useState } from 'react'
import {
  buildDeviceCatalog,
  nextDeviceState,
  notesForDevice,
  type DeviceState,
  type GroundingKind,
} from '../scheme'
import { useAppStore, useCan, useOperational } from '../store'

const STATE_LABELS: Record<DeviceState, string> = {
  closed: 'Включён',
  open: 'Отключён',
  reserve: 'Резерв',
  unknown: 'Не задано',
}

const ATS_POSITION_LABELS = {
  enabled: 'введён в работу',
  disabled: 'выведен из работы',
} as const

const GROUNDING_KINDS: GroundingKind[] = ['ЗН', 'ПЗ']

const GROUNDING_LABELS: Record<GroundingKind, string> = {
  ЗН: 'ЗН · заземляющий нож',
  ПЗ: 'ПЗ · переносное заземление',
}

interface Props {
  selectedId: string | null
}

export default function DevicePanel({ selectedId }: Props) {
  const scheme = useAppStore((state) => state.scheme)
  const operational = useOperational()
  const canToggle = useCan('toggleDevice')
  const canGround = useCan('setGrounding')
  const canAtsPosition = useCan('setAtsPosition')
  const canManageNotes = useCan('manageNotes')

  const toggleDevice = useAppStore((state) => state.toggleDevice)
  const setGrounding = useAppStore((state) => state.setGrounding)
  const setAtsState = useAppStore((state) => state.setAtsState)
  const addNoteAction = useAppStore((state) => state.addNote)
  const removeNoteAction = useAppStore((state) => state.removeNote)

  const catalog = useMemo(() => buildDeviceCatalog(scheme), [scheme])

  // Черновик заметки привязан к выбранному аппарату: при смене выбора поле пустое.
  const [deviceDraft, setDeviceDraft] = useState<{ id: string | null; text: string }>({
    id: null,
    text: '',
  })
  const [schemeNoteText, setSchemeNoteText] = useState('')
  const noteText = deviceDraft.id === selectedId ? deviceDraft.text : ''
  const setNoteText = (text: string) => setDeviceDraft({ id: selectedId, text })

  const info = selectedId ? catalog[selectedId] : undefined
  const isAts = info?.kind === 'ats'
  const atsOps = isAts && selectedId ? operational.ats[selectedId] : undefined
  const devOps = selectedId ? operational.devices[selectedId] : undefined
  const currentState: DeviceState = isAts
    ? (atsOps?.state ?? 'unknown')
    : (devOps?.state ?? 'unknown')
  const grounding = devOps?.grounding ?? null
  const isOpen = currentState === 'open'
  // Инвариант: заземление ставится только на отключённый аппарат, а
  // заземлённый аппарат нельзя включить, пока заземление не снято.
  const toggleBlockedByGrounding = !isAts && grounding !== null && currentState !== 'closed'

  const deviceNotes = selectedId ? notesForDevice(operational, selectedId) : []
  const schemeNotes = operational.notes.filter((note) => !note.deviceId)

  const toggle = () => {
    if (!selectedId || !canToggle) return
    if (isAts) {
      setAtsState(selectedId, { state: nextDeviceState(currentState) })
    } else {
      toggleDevice(selectedId)
    }
  }

  const submitDeviceNote = () => {
    if (!selectedId || !canManageNotes) return
    const text = noteText.trim()
    if (!text) return
    addNoteAction(text, selectedId)
    setDeviceDraft({ id: selectedId, text: '' })
  }

  const submitSchemeNote = () => {
    if (!canManageNotes) return
    const text = schemeNoteText.trim()
    if (!text) return
    addNoteAction(text)
    setSchemeNoteText('')
  }

  return (
    <aside className="device-panel" aria-label="Панель аппарата">
      <h2>Аппарат</h2>

      {info && selectedId ? (
        <>
          <div className="device-title">{info.title}</div>
          <div className="device-subtitle">{info.subtitle}</div>
          <div className="device-meta">
            <span className={`voltage-badge ${info.voltage === '10 кВ' ? 'v10' : 'v04'}`}>
              {info.voltage}
            </span>
          </div>

          <section className="panel-section">
            <h3>Положение</h3>
            <div className="state-row">
              <span className={`state-badge state-${currentState}`}>
                {STATE_LABELS[currentState]}
              </span>
              {canToggle && (
                <button
                  type="button"
                  className="action-btn"
                  disabled={toggleBlockedByGrounding}
                  onClick={toggle}
                >
                  {currentState === 'closed' ? 'Отключить' : 'Включить'}
                </button>
              )}
            </div>
            {canToggle && toggleBlockedByGrounding && (
              <p className="panel-hint">Сначала снимите заземление, затем включайте аппарат.</p>
            )}
            {canToggle && (
              <p className="panel-hint">Двойной клик по УГО на схеме тоже переключает.</p>
            )}
          </section>

          {isAts && (
            <section className="panel-section">
              <h3>Положение АВР</h3>
              {canAtsPosition ? (
                <div className="button-row">
                  <button
                    type="button"
                    className={`toggle-btn${atsOps?.position === 'enabled' ? ' active' : ''}`}
                    aria-pressed={atsOps?.position === 'enabled'}
                    onClick={() => selectedId && setAtsState(selectedId, { position: 'enabled' })}
                  >
                    Ввести в работу
                  </button>
                  <button
                    type="button"
                    className={`toggle-btn${atsOps?.position === 'disabled' ? ' active' : ''}`}
                    aria-pressed={atsOps?.position === 'disabled'}
                    onClick={() => selectedId && setAtsState(selectedId, { position: 'disabled' })}
                  >
                    Вывести из работы
                  </button>
                </div>
              ) : (
                <span className="state-badge">
                  {atsOps ? ATS_POSITION_LABELS[atsOps.position] : '—'}
                </span>
              )}
              <p className="panel-hint">Заземление для АВР в модели не предусмотрено.</p>
            </section>
          )}

          {!isAts && (
            <section className="panel-section">
              <h3>Заземление</h3>
              {canGround ? (
                <div className="button-row">
                  {GROUNDING_KINDS.map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      className={`toggle-btn${grounding === kind ? ' active' : ''}`}
                      aria-pressed={grounding === kind}
                      disabled={!isOpen || (grounding !== null && grounding !== kind)}
                      onClick={() =>
                        selectedId && setGrounding(selectedId, grounding === kind ? null : kind)
                      }
                    >
                      {GROUNDING_LABELS[kind]}
                    </button>
                  ))}
                  {grounding && (
                    <button
                      type="button"
                      className="toggle-btn"
                      onClick={() => selectedId && setGrounding(selectedId, null)}
                    >
                      Снять заземление
                    </button>
                  )}
                </div>
              ) : (
                <span className="state-badge">
                  {grounding ? GROUNDING_LABELS[grounding] : 'не установлено'}
                </span>
              )}
              {canGround && !isOpen && (
                <p className="panel-hint">
                  Заземление устанавливается только на отключённый аппарат.
                </p>
              )}
            </section>
          )}

          <section className="panel-section">
            <h3>Заметки к аппарату</h3>
            {deviceNotes.length === 0 && <p className="panel-empty">Нет заметок</p>}
            {deviceNotes.length > 0 && (
              <ul className="notes-list">
                {deviceNotes.map((note) => (
                  <li key={note.id}>
                    <span>{note.text}</span>
                    {canManageNotes && (
                      <button
                        type="button"
                        className="note-del"
                        aria-label="Удалить заметку"
                        onClick={() => removeNoteAction(note.id)}
                      >
                        ×
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {canManageNotes && (
              <div className="note-form">
                <textarea
                  value={noteText}
                  onChange={(event) => setNoteText(event.target.value)}
                  placeholder="Заметка к аппарату (не меняет структуру схемы)"
                  rows={2}
                />
                <button
                  type="button"
                  className="action-btn"
                  disabled={!noteText.trim()}
                  onClick={submitDeviceNote}
                >
                  Добавить заметку
                </button>
              </div>
            )}
          </section>
        </>
      ) : (
        <p className="panel-empty">Кликните по аппарату на схеме, чтобы увидеть его состояние.</p>
      )}

      <section className="panel-section">
        <h3>Заметки к схеме</h3>
        {schemeNotes.length === 0 && <p className="panel-empty">Нет заметок</p>}
        {schemeNotes.length > 0 && (
          <ul className="notes-list">
            {schemeNotes.map((note) => (
              <li key={note.id}>
                <span>{note.text}</span>
                {canManageNotes && (
                  <button
                    type="button"
                    className="note-del"
                    aria-label="Удалить заметку"
                    onClick={() => removeNoteAction(note.id)}
                  >
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {canManageNotes && (
          <div className="note-form">
            <textarea
              value={schemeNoteText}
              onChange={(event) => setSchemeNoteText(event.target.value)}
              placeholder="Заметка по схеме целиком"
              rows={2}
            />
            <button
              type="button"
              className="action-btn"
              disabled={!schemeNoteText.trim()}
              onClick={submitSchemeNote}
            >
              Добавить заметку
            </button>
          </div>
        )}
      </section>
    </aside>
  )
}
