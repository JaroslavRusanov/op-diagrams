import raw from './scheme-3100-3106.json'
import type { Scheme } from './types'

export type * from './types'

/** Типизированная модель схемы РТП-3100 (извлечена из PDF). */
export const scheme = raw as unknown as Scheme

export default scheme
