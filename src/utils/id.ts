/**
 * Единый генератор идентификаторов с fallback для небезопасного контекста
 * (plain HTTP вне localhost), где `crypto.randomUUID` может отсутствовать.
 */
export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    try {
      return crypto.randomUUID()
    } catch {
      // Некоторые среды объявляют randomUUID, но не дают его вызвать.
    }
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
