import { describe, expect, it } from 'vitest'
import { can, DEFAULT_ROLE, isRole, ROLES } from '../../src/roles/index'
import type { Action, Role } from '../../src/roles/index'

const ALL_ACTIONS: Action[] = [
  'viewScheme',
  'createElement',
  'editElement',
  'deleteElement',
  'editConnections',
  'editSchemeMeta',
  'toggleDevice',
  'setAtsPosition',
  'setGrounding',
  'manageNotes',
]

const OPERATIONAL_ACTIONS: Action[] = [
  'viewScheme',
  'toggleDevice',
  'setAtsPosition',
  'setGrounding',
  'manageNotes',
]

describe('роли и права', () => {
  it('по умолчанию роль user (наименее полномочная)', () => {
    expect(DEFAULT_ROLE).toBe('user')
  })

  it('user может только просматривать схему', () => {
    for (const action of ALL_ACTIONS) {
      expect(can('user', action)).toBe(action === 'viewScheme')
    }
  })

  it('dispatch управляет только оперативным состоянием', () => {
    for (const action of ALL_ACTIONS) {
      expect(can('dispatch', action)).toBe(OPERATIONAL_ACTIONS.includes(action))
    }
  })

  it('editor может всё', () => {
    for (const action of ALL_ACTIONS) {
      expect(can('editor', action)).toBe(true)
    }
  })

  it('isRole проверяет известные роли', () => {
    expect(isRole('editor')).toBe(true)
    expect(isRole('dispatch')).toBe(true)
    expect(isRole('user')).toBe(true)
    expect(isRole('admin')).toBe(false)
    expect(ROLES.map((role) => role.id)).toEqual<Role[]>(['editor', 'dispatch', 'user'])
  })
})
