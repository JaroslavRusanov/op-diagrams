import { useEffect } from 'react'
import { fileBlob, MAX_FILE_BYTES, type DraftStore } from './draft'
import { parseDocument, type Document } from './model'

export function useEditorFiles(status: DraftStore['status'], dirty: boolean, setError: (message: string) => void) {
  useEffect(() => {
    if ((status !== 'unavailable' && status !== 'invalid' && status !== 'unreadable') || !dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [status, dirty])

  const readFile = async (file: File): Promise<Document> => {
    if (file.size > MAX_FILE_BYTES) throw new Error('Файл слишком большой (максимум 2 МБ).')
    return parseDocument(JSON.parse(await file.text()) as unknown)
  }
  const save = (doc: Document) => {
    try {
      const url = URL.createObjectURL(fileBlob(doc))
      const link = window.document.createElement('a')
      link.href = url; link.download = 'scheme.json'; link.click()
      URL.revokeObjectURL(url)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить JSON.')
    }
  }
  return { readFile, save }
}
