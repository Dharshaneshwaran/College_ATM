import { useEffect, useState, useSyncExternalStore } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ForgotPasswordPage, LoginPage } from './auth'
import { ForgotPasswordPage as DesktopForgot, LoginPage as DesktopLogin } from './desktop/auth'
import { AppShell as DesktopShell } from './desktop/pages'
import './desktop/desktop.css'
import { api, getToken, prefetch, setToken, type User } from './lib'
import { AppShell } from './shell'

/** Desktop layout from 1024 px (Tailwind `lg`), mobile layout below. */
const DESKTOP = '(min-width: 1024px)'
function useIsDesktop() {
  return useSyncExternalStore(
    cb => {
      const m = window.matchMedia(DESKTOP)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(DESKTOP).matches,
  )
}

export default function App() {
  // undefined = still checking the saved token, null = signed out.
  const [user, setUser] = useState<User | null | undefined>(getToken() ? undefined : null)
  const desktop = useIsDesktop()

  useEffect(() => {
    if (user !== undefined) return
    // Start loading the class while the saved login is still being checked.
    prefetch('/classes')
    api<User>('/me')
      .then(setUser)
      .catch(() => { setToken(null); setUser(null) })
  }, [user])

  async function logout() {
    try { await api('/auth/logout', { method: 'POST' }) } catch { /* session may already be gone */ }
    setToken(null)
    setUser(null)
  }

  const onLogin = (u: User) => { prefetch('/classes'); setUser(u) }

  if (user === undefined) return <div className="h-dvh bg-background" aria-busy="true" />

  return (
    <BrowserRouter>
      <div className={desktop ? 'desktop' : undefined}>
        <Routes>
          <Route path="/login" element={user ? <Navigate to="/app" replace /> : desktop ? <DesktopLogin onLogin={onLogin} /> : <LoginPage onLogin={onLogin} />} />
          <Route path="/forgot-password" element={desktop ? <DesktopForgot /> : <ForgotPasswordPage />} />
          <Route
            path="/app/*"
            element={!user ? <Navigate to="/login" replace /> : desktop ? <DesktopShell user={user} onLogout={logout} /> : <AppShell user={user} onLogout={logout} />}
          />
          <Route path="*" element={<Navigate to={user ? '/app' : '/login'} replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}
