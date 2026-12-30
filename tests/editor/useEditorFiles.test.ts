import { afterEach, describe, expect, it, vi } from 'vitest'
import { MAX_FILE_BYTES } from '../../src/editor/draft'
import { emptyDocument } from '../../src/editor/model'
import { readEditorFile, saveEditorDocument } from '../../src/editor/useEditorFiles'

const file = (size: number, text: () => Promise<string>) => ({ size, text } as unknown as File)

function stubExport(overrides: { createObjectURL?: (blob: Blob) => string; click?: () => void } = {}) {
  const anchor = { href: '', download: '', click: vi.fn(overrides.click ?? (() => {})) }
  const createElement = vi.fn(() => anchor)
  const createObjectURL = vi.fn(overrides.createObjectURL ?? (() => 'blob:scheme'))
  const revokeObjectURL = vi.fn()
  vi.stubGlobal('window', { document: { createElement } })
  vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
  return { anchor, createElement, createObjectURL, revokeObjectURL }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('editor file operations', () => {
  it('rejects oversized files before reading them', async () => {
    const text = vi.fn(async () => '{}')
    await expect(readEditorFile(file(MAX_FILE_BYTES + 1, text)))
      .rejects.toMatchObject({ message: 'Файл слишком большой (максимум 2 МБ).' })
    expect(text).not.toHaveBeenCalled()
  })

  it('reports a localized read failure instead of the browser error', async () => {
    const result = readEditorFile(file(10, async () => { throw new Error('NotReadableError: browser details') }))
    await expect(result).rejects.toMatchObject({ message: 'Не удалось прочитать файл JSON.' })
  })

  it('keeps malformed JSON distinct from invalid schema', async () => {
    await expect(readEditorFile(file(10, async () => '{broken'))).rejects.toBeInstanceOf(SyntaxError)
    await expect(readEditorFile(file(10, async () => JSON.stringify({ ...emptyDocument(), devices: 'bad' }))))
      .rejects.toMatchObject({ message: 'Некорректный файл схемы: проверьте формат, координаты и подключения.' })
  })

  it('parses a valid document without changing its data', async () => {
    const doc = { ...emptyDocument(), name: 'ТП' }
    await expect(readEditorFile(file(10, async () => JSON.stringify(doc)))).resolves.toEqual(doc)
  })

  it('exports the same JSON format and clears the error on success', async () => {
    const doc = { ...emptyDocument(), name: 'Схема' }
    const setError = vi.fn()
    const { anchor, createElement, createObjectURL, revokeObjectURL } = stubExport()
    saveEditorDocument(doc, setError)
    expect(setError).toHaveBeenCalledWith('')
    expect(createElement).toHaveBeenCalledWith('a')
    expect(anchor.href).toBe('blob:scheme')
    expect(anchor.download).toBe('scheme.json')
    expect(anchor.click).toHaveBeenCalledOnce()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:scheme')
    const blob = createObjectURL.mock.calls[0][0]
    expect(blob.type).toBe('application/json')
    expect(JSON.parse(await blob.text())).toEqual(doc)
  })

  it('hides browser download failures behind the localized message', () => {
    const setError = vi.fn()
    const { revokeObjectURL } = stubExport({ click: () => { throw new Error('NotAllowedError: blocked') } })
    saveEditorDocument(emptyDocument(), setError)
    expect(setError).toHaveBeenCalledTimes(1)
    expect(setError).toHaveBeenCalledWith('Не удалось сохранить JSON.')
    expect(revokeObjectURL).toHaveBeenCalled()
  })

  it('hides browser URL creation failures behind the localized message', () => {
    const setError = vi.fn()
    const { createElement } = stubExport({ createObjectURL: () => { throw new Error('SecurityError: blocked') } })
    saveEditorDocument(emptyDocument(), setError)
    expect(setError).toHaveBeenCalledTimes(1)
    expect(setError).toHaveBeenCalledWith('Не удалось сохранить JSON.')
    expect(createElement).not.toHaveBeenCalled()
  })

  it('preserves localized validation errors from the exported document', () => {
    const setError = vi.fn()
    stubExport()
    saveEditorDocument({ ...emptyDocument(), schemaVersion: 'bad' } as unknown as ReturnType<typeof emptyDocument>, setError)
    expect(setError).toHaveBeenCalledWith('Некорректный файл схемы: проверьте формат, координаты и подключения.')
  })
})
