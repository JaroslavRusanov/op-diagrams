// Роли пользователей и их права.
//
// Роль — это не «режим экрана», а набор допустимых действий над схемой:
// структуру меняет только редактор, оперативное состояние — редактор и
// диспетчер, пользователь только смотрит. Права проверяем через can(),
// а не сравнением role === '...' по компонентам: так UI и обработчики
// опираются на одну матрицу.

export type Role = 'editor' | 'dispatch' | 'user'

/** Действия, на которые проверяются права. */
export type Action =
  // Просмотр схемы.
  | 'viewScheme'
  // Структура схемы — только редактор.
  | 'createElement'
  | 'editElement'
  | 'deleteElement'
  | 'editConnections'
  | 'editSchemeMeta'
  // Оперативное состояние — редактор и диспетчер.
  | 'toggleDevice'
  | 'setAtsPosition'
  | 'setGrounding'
  | 'manageNotes'

const PERMISSIONS: Record<Role, ReadonlySet<Action>> = {
  editor: new Set<Action>([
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
  ]),
  dispatch: new Set<Action>([
    'viewScheme',
    'toggleDevice',
    'setAtsPosition',
    'setGrounding',
    'manageNotes',
  ]),
  user: new Set<Action>(['viewScheme']),
}

/** Роль по умолчанию — наименее полномочная. */
export const DEFAULT_ROLE: Role = 'user'

export function can(role: Role, action: Action): boolean {
  return PERMISSIONS[role].has(action)
}

export interface RoleInfo {
  id: Role
  title: string
  description: string
}

/** Роли в порядке отображения в интерфейсе. */
export const ROLES: readonly RoleInfo[] = [
  {
    id: 'editor',
    title: 'Редактор',
    description: 'Структура схемы: элементы, связи, номиналы, подписи',
  },
  {
    id: 'dispatch',
    title: 'Диспетчер',
    description: 'Положение аппаратов, заземления, АВР, заметки',
  },
  {
    id: 'user',
    title: 'Пользователь',
    description: 'Только просмотр схемы',
  },
]

export function isRole(value: string): value is Role {
  return ROLES.some((role) => role.id === value)
}
