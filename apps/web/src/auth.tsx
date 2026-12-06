// "Student · 1 Login" from Figma: blue hero, role tabs, fields, Forgot password, Sign in.
// Owner decision: sign in with email (Figma shows register number). The role tab is checked
// against the account, so a Mentor cannot sign in on the Student tab by mistake.
import { ArrowLeft } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api, errorText, roleLabel, setToken, type Role, type User } from './lib'
import { Logo } from './shell'
import { Button, Field, Input, Notice, Segmented } from './ui'

/** Must match OTP_TTL_SECONDS in apps/api/src/reset.rs. */
const OTP_SECONDS = 30

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-2">
      <header className="hero rounded-b-screen px-5 pt-[max(56px,env(safe-area-inset-top))] pb-10 lg:flex lg:flex-col lg:justify-center lg:rounded-none lg:px-16">
        <div className="mx-auto w-full max-w-[480px]">
          <Logo />
          <span className="mt-5 grid size-16 place-items-center rounded-full bg-white text-h2 font-extrabold text-primary">OD</span>
          <h1 className="mt-4 text-display font-extrabold text-balance">OD Management System</h1>
          <p className="mt-3 text-[14px] leading-5 font-medium text-white/90">Online On-Duty (OD) request portal for students, mentors and Heads of Department.</p>
        </div>
      </header>
      <main className="px-5 pt-7 pb-10 lg:flex lg:items-center lg:justify-center lg:px-16">
        <div className="mx-auto w-full max-w-[420px]">{children}</div>
      </main>
    </div>
  )
}

export function LoginPage({ onLogin }: { onLogin: (u: User) => void }) {
  const id = useId()
  const navigate = useNavigate()
  const resetDone = (useLocation().state as { reset?: boolean } | null)?.reset
  const [role, setRole] = useState<Role>('student')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!email.trim() || !password) return setError('Enter your email and password.')
    setPending(true)
    setError('')
    try {
      const res = await api<{ token: string; user: User }>('/auth/login', { body: { email: email.trim(), password } })
      if (res.user.role !== role) {
        // End the session the server just created, then explain which tab to use.
        await fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${res.token}` } }).catch(() => {})
        setError(`This is a ${roleLabel(res.user.role)} account. Choose the ${roleLabel(res.user.role)} tab and sign in again.`)
        return
      }
      setToken(res.token)
      onLogin(res.user)
      navigate('/app')
    } catch (err) {
      setError(errorText(err, 'Sign in failed.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthLayout>
      <h2 className="text-h2 font-extrabold">Sign in to continue</h2>
      <form className="mt-4 flex flex-col gap-4" onSubmit={submit} noValidate aria-busy={pending}>
        <Segmented<Role>
          label="Sign in as"
          value={role}
          onChange={r => { setRole(r); setError('') }}
          options={[{ value: 'student', label: 'Student' }, { value: 'mentor', label: 'Mentor' }, { value: 'hod', label: 'HOD' }]}
        />
        {resetDone && <Notice tone="success">Password changed. Sign in with the new password.</Notice>}
        <Field label="Email address" htmlFor={`${id}-email`}>
          <Input id={`${id}-email`} type="email" inputMode="email" autoComplete="username" placeholder="you@college.edu" value={email} onChange={e => setEmail(e.target.value)} readOnly={pending} />
        </Field>
        <Field label="Password" htmlFor={`${id}-pw`}>
          <div className="relative">
            <Input id={`${id}-pw`} type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" className="pr-16" value={password} onChange={e => setPassword(e.target.value)} readOnly={pending} />
            <button type="button" className="absolute inset-y-1.5 right-1.5 min-w-14 cursor-pointer rounded-[10px] text-small font-bold text-label hover:bg-muted" aria-pressed={show} onClick={() => setShow(v => !v)}>{show ? 'Hide' : 'Show'}</button>
          </div>
        </Field>
        <Link to="/forgot-password" className="self-end text-body font-bold text-primary hover:underline">Forgot password?</Link>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</Button>
        <p className="text-center text-small font-medium text-label">Trouble signing in? Contact your department office.</p>
      </form>
    </AuthLayout>
  )
}

export function ForgotPasswordPage() {
  const id = useId()
  const navigate = useNavigate()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [secondsLeft, setSecondsLeft] = useState(0)

  // Countdown matching the 30 s life of the code on the server.
  useEffect(() => {
    if (secondsLeft <= 0) return
    const t = setTimeout(() => setSecondsLeft(s => s - 1), 1000)
    return () => clearTimeout(t)
  }, [secondsLeft])

  async function sendCode(e?: FormEvent) {
    e?.preventDefault()
    if (!email.includes('@')) return setError('Enter a valid email address.')
    setPending(true)
    setError('')
    try {
      const res = await api<{ message: string }>('/auth/forgot-password', { body: { email: email.trim() } })
      setInfo(res.message)
      setStep('code')
      setCode('')
      setSecondsLeft(OTP_SECONDS)
    } catch (err) {
      setError(errorText(err, 'The code could not be sent.'))
    } finally {
      setPending(false)
    }
  }

  async function reset(e: FormEvent) {
    e.preventDefault()
    if (!/^\d{6}$/.test(code.trim())) return setError('Enter the 6-digit code from the email.')
    if (password.length < 8) return setError('The new password must be at least 8 characters.')
    if (password !== confirm) return setError('The two passwords do not match.')
    setPending(true)
    setError('')
    try {
      await api('/auth/reset-password', { body: { email: email.trim(), code: code.trim(), new_password: password } })
      setToken(null)
      navigate('/login', { state: { reset: true } })
    } catch (err) {
      setError(errorText(err, 'The password could not be changed.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthLayout>
      <h2 className="text-h2 font-extrabold">Reset your password</h2>
      <p className="mt-2 text-body font-medium text-label">
        {step === 'email' ? 'We will email you a 6-digit code. It is valid for 30 seconds.' : `Enter the code sent to ${email}.`}
      </p>
      {step === 'email' ? (
        <form className="mt-5 flex flex-col gap-4" onSubmit={sendCode} noValidate>
          <Field label="Email address" htmlFor={`${id}-email`}>
            <Input id={`${id}-email`} type="email" inputMode="email" autoComplete="username" placeholder="you@college.edu" value={email} onChange={e => setEmail(e.target.value)} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" size="lg" disabled={pending}>{pending ? 'Sending…' : 'Send code'}</Button>
        </form>
      ) : (
        <form className="mt-5 flex flex-col gap-4" onSubmit={reset} noValidate>
          {info && <Notice>{info}</Notice>}
          <Field
            label="6-digit code"
            htmlFor={`${id}-code`}
            aside={<span className={secondsLeft > 0 ? 'text-small font-bold tabular-nums text-label' : 'text-small font-bold text-danger'} aria-live="polite">{secondsLeft > 0 ? `Expires in ${secondsLeft}s` : 'Code expired'}</span>}
          >
            <Input id={`${id}-code`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" className="text-center text-[20px] font-bold tracking-[0.5em] tabular-nums" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="New password" htmlFor={`${id}-pw`}>
            <Input id={`${id}-pw`} type="password" autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={e => setPassword(e.target.value)} />
          </Field>
          <Field label="Confirm new password" htmlFor={`${id}-pw2`}>
            <Input id={`${id}-pw2`} type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" size="lg" disabled={pending || secondsLeft <= 0}>{pending ? 'Saving…' : 'Change password'}</Button>
          <Button type="button" variant="outline" size="lg" disabled={pending || secondsLeft > 0} onClick={() => sendCode()}>
            {secondsLeft > 0 ? `Send a new code in ${secondsLeft}s` : 'Send a new code'}
          </Button>
        </form>
      )}
      <Link to="/login" className="mt-6 flex items-center justify-center gap-2 text-body font-bold text-primary hover:underline">
        <ArrowLeft className="size-4" />Back to sign in
      </Link>
    </AuthLayout>
  )
}
