import { useEffect } from 'react'
import i18n from '../i18n'
import { fileBlob, MAX_FILE_BYTES, type DraftStore } from './draft'
import { parseDocument, type Document } from './model'

export async function readEditorFile(file: File): Promise<Document> {
  if (file.size > MAX_FILE_BYTES) throw new Error(i18n.t('errors:files.tooLarge'))
  let text: string
  try {
    text = await file.text()
  } catch {
    throw new Error(i18n.t('errors:files.readFailed'))
  }
  return parseDocument(JSON.parse(text) as unknown)
}

export function saveEditorDocument(doc: Document, setError: (message: string) => void) {
  let blob: Blob
  try {
    blob = fileBlob(doc)
  } catch (reason) {
    setError(reason instanceof Error ? reason.message : i18n.t('errors:files.saveFailed'))
    return
  }
  try {
    const url = URL.createObjectURL(blob)
    try {
      const link = window.document.createElement('a')
      link.href = url; link.download = 'scheme.json'; link.click()
    } finally {
      URL.revokeObjectURL(url)
    }
    setError('')
  } catch {
    setError(i18n.t('errors:files.saveFailed'))
  }
}

export function useEditorFiles(status: DraftStore['status'], dirty: boolean, setError: (message: string) => void) {
  useEffect(() => {
    if ((status !== 'unavailable' && status !== 'invalid' && status !== 'unreadable') || !dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [status, dirty])

  return { readFile: readEditorFile, save: (doc: Document) => saveEditorDocument(doc, setError) }
}
