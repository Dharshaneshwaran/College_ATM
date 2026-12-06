import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ForgotPasswordPage, LoginPage } from './auth'
import { api, getToken, setToken, type User } from './lib'
import { AppShell } from './shell'

export default function App() {
  // undefined = still checking the saved token, null = signed out.
  const [user, setUser] = useState<User | null | undefined>(getToken() ? undefined : null)

  useEffect(() => {
    if (user !== undefined) return
    api<User>('/me')
      .then(setUser)
      .catch(() => { setToken(null); setUser(null) })
  }, [user])

  async function logout() {
    try { await api('/auth/logout', { method: 'POST' }) } catch { /* session may already be gone */ }
    setToken(null)
    setUser(null)
  }

  if (user === undefined) return <div className="h-dvh bg-background" aria-busy="true" />

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/app" replace /> : <LoginPage onLogin={setUser} />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/app/*" element={user ? <AppShell user={user} onLogout={logout} /> : <Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to={user ? '/app' : '/login'} replace />} />
      </Routes>
    </BrowserRouter>
  )
}
