import { create } from 'zustand'
import { DEFAULT_ROLE, type Role } from '../roles'

interface AppState {
  role: Role
  setRole: (role: Role) => void
}

export const useAppStore = create<AppState>((set) => ({
  role: DEFAULT_ROLE,
  setRole: (role) => set({ role }),
}))

export const useRole = () => useAppStore((state) => state.role)
