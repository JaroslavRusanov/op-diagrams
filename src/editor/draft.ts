import { createStore } from 'zustand/vanilla'
import i18n from '../i18n'
import { emptyDocument, parseDocument, withConnectionNames } from './model'
import type { Document } from './model'

export const DRAFT_KEY = 'op-diagrams:editor-draft'
export const MAX_FILE_BYTES = 2_000_000
const HISTORY_LIMIT = 50

type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type Update = Document | ((previous: Document) => Document)
type Status = 'empty' | 'saved' | 'unavailable' | 'invalid' | 'unreadable'

export interface DraftStore {
  doc: Document
  committed: Document
  past: Document[]
  future: Document[]
  status: Status
  validationError: string | null
  dirty: boolean
  revision: number
  update: (update: Update, preview?: boolean) => void
  commitPreview: () => void
  cancelPreview: () => void
  undo: () => void
  redo: () => void
  replace: (doc: Document) => void
  reset: () => boolean
  discardInvalid: () => void
}

export function fileBlob(doc: Document): Blob {
  const normalized = withConnectionNames(parseDocument(doc))
  const blob = new Blob([JSON.stringify(normalized, null, 2)], { type: 'application/json' })
  if (blob.size > MAX_FILE_BYTES) throw new Error(i18n.t('errors:files.schemaTooLarge'))
  return blob
}

export function createDraftStore(storage: () => StoragePort) {
  let initial = emptyDocument()
  let status: Status = 'empty'
  try {
    const raw = storage().getItem(DRAFT_KEY)
    if (raw !== null) {
      try {
        initial = parseDocument(JSON.parse(raw) as unknown)
        status = 'saved'
      } catch {
        status = 'invalid'
      }
    }
  } catch {
    status = 'unreadable'
  }

  return createStore<DraftStore>((set, get) => {
    const persist = (doc: Document): Status => {
      if (get().status === 'invalid' || get().status === 'unreadable') return get().status
      try {
        storage().setItem(DRAFT_KEY, JSON.stringify(doc))
        return 'saved'
      } catch {
        return 'unavailable'
      }
    }
    const commit = (doc: Document, clearHistory = false) => {
      const state = get()
      try {
        doc = withConnectionNames(parseDocument(doc))
      } catch {
        set({ doc: state.committed, validationError: i18n.t('errors:draft.invalidUpdate') })
        return
      }
      if (!clearHistory && JSON.stringify(doc) === JSON.stringify(state.committed)) {
        set({ doc: state.committed })
        return
      }
      const nextStatus = persist(doc)
      set({
        doc, committed: doc, status: nextStatus, dirty: true, validationError: null,
        past: clearHistory ? [] : [...state.past, state.committed].slice(-HISTORY_LIMIT),
        future: [],
      })
    }
    const restore = (doc: Document, past: Document[], future: Document[]) => {
      set({ doc, committed: doc, past, future, status: persist(doc), dirty: true, validationError: null })
    }
    return {
      doc: initial, committed: initial, past: [], future: [], status, dirty: status !== 'empty', validationError: null, revision: 0,
      update: (update, preview = false) => {
        const doc = typeof update === 'function' ? update(get().doc) : update
        if (preview) set({ doc })
        else commit(doc)
      },
      commitPreview: () => commit(get().doc),
      cancelPreview: () => set({ doc: get().committed }),
      undo: () => {
        const { past, committed, future } = get()
        if (past.length) restore(past[past.length - 1], past.slice(0, -1), [committed, ...future])
      },
      redo: () => {
        const { past, committed, future } = get()
        if (future.length) restore(future[0], [...past, committed].slice(-HISTORY_LIMIT), future.slice(1))
      },
      replace: (doc) => {
        const previous = get().committed
        commit(doc, true)
        if (get().committed !== previous) set({ revision: get().revision + 1 })
      },
      reset: () => {
        const state = get()
        if (state.status === 'invalid' || state.status === 'unreadable') return false
        try {
          storage().removeItem(DRAFT_KEY)
        } catch {
          set({ validationError: i18n.t('errors:draft.resetStorageFailed') })
          return false
        }
        const empty = emptyDocument()
        set({ doc: empty, committed: empty, past: [], future: [], status: 'empty', dirty: false,
          validationError: null, revision: state.revision + 1 })
        return true
      },
      discardInvalid: () => {
        try {
          storage().setItem(DRAFT_KEY, JSON.stringify(get().committed))
          set({ status: 'saved' })
        } catch {
          // Keep the existing draft protected if the replacement fails.
        }
      },
    }
  })
}
