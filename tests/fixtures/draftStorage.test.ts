import { describe, expect, it } from 'vitest'
import { DRAFT_KEY } from '../../src/editor/draft'
import { memoryStorage } from './draftStorage'

describe('in-memory draft storage', () => {
  it('preserves initial values, including an empty string', () => {
    expect(memoryStorage().getItem(DRAFT_KEY)).toBeNull()
    expect(memoryStorage('').getItem(DRAFT_KEY)).toBe('')
    expect(memoryStorage('{broken').getItem(DRAFT_KEY)).toBe('{broken')
  })

  it('isolates instances and supports writes and removals', () => {
    const first = memoryStorage()
    const second = memoryStorage()
    first.setItem(DRAFT_KEY, 'draft')
    expect(first.getItem(DRAFT_KEY)).toBe('draft')
    expect(second.getItem(DRAFT_KEY)).toBeNull()
    first.removeItem(DRAFT_KEY)
    expect(first.getItem(DRAFT_KEY)).toBeNull()
  })
})
