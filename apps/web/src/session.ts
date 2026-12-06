import { createContext, useContext } from 'react'
import type { ClassInfo, User } from './lib'

export type Session = { user: User; cls: ClassInfo; logout: () => void }
export const SessionContext = createContext<Session | null>(null)

export function useSession() {
  const s = useContext(SessionContext)
  if (!s) throw new Error('useSession outside AppShell')
  return s
}
