// Sign-in and forgot-password screens. Layout follows TMM's SignInPage (story column + bordered panel).
import { ArrowLeft, ArrowRight, Check, KeyRound, ShieldCheck } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, errorText, setToken, type User } from '../lib'
import { Button, Field, Input, Notice } from './ui'

/** Must match OTP_TTL_SECONDS in apps/api/src/reset.rs. */
const OTP_SECONDS = 30
const YEAR = new Date().getFullYear()

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center px-6">
          <span className="flex items-center gap-2 font-semibold">
            <span className="grid size-8 place-items-center rounded-md bg-primary text-xs text-white">CA</span>
            College Attendance
          </span>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-[1160px] flex-1 items-center gap-16 px-6 py-12 md:grid-cols-2">
        <section className="hidden max-w-[470px] md:block">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Department of AI &amp; DS</p>
          <h2 className="mt-3 text-4xl leading-tight font-semibold tracking-tight">Attendance and OD.<br />One place.</h2>
          <p className="mt-5 text-lg text-muted-foreground">Mentors and the HOD mark attendance period by period, on the class timetable.</p>
          <ul className="mt-8 grid gap-3 text-sm">
            {['Per-period attendance', 'Fixed class timetable', 'Sign in with your college email'].map(t => (
              <li key={t} className="flex items-center gap-3"><Check className="size-4" />{t}</li>
            ))}
          </ul>
        </section>
        <section className="w-full rounded-xl border border-border bg-card p-6 shadow-sm sm:p-10 md:max-w-[440px] md:justify-self-end">
          {children}
        </section>
      </main>
      <footer className="mx-auto w-full max-w-[1160px] px-6 py-5 text-xs text-muted-foreground">© {YEAR} College Attendance</footer>
    </div>
  )
}

function PanelHeading({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div>
      <span className="mb-5 inline-flex rounded-lg border border-border p-2.5">{icon}</span>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
    </div>
  )
}

export function LoginPage({ onLogin }: { onLogin: (u: User) => void }) {
  const id = useId()
  const navigate = useNavigate()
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
      <PanelHeading icon={<ShieldCheck className="size-5" />} title="Welcome back" text="Student, Mentor or HOD: use your college email." />
      <form className="mt-8 flex flex-col gap-5" onSubmit={submit} noValidate aria-busy={pending}>
        <Field label="Email address" htmlFor={`${id}-email`}>
          <Input id={`${id}-email`} type="email" autoComplete="username" placeholder="you@college.edu" value={email} onChange={e => setEmail(e.target.value)} readOnly={pending} />
        </Field>
        <Field label="Password" htmlFor={`${id}-pw`} aside={<Link to="/forgot-password" className="text-xs text-muted-foreground hover:text-foreground hover:underline">Forgot password?</Link>}>
          <div className="relative">
            <Input id={`${id}-pw`} type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" className="pr-16" value={password} onChange={e => setPassword(e.target.value)} readOnly={pending} />
            <button type="button" className="absolute inset-y-1 right-1 min-w-[54px] cursor-pointer rounded-md text-xs font-medium text-muted-foreground hover:bg-muted" aria-pressed={show} onClick={() => setShow(v => !v)}>{show ? 'Hide' : 'Show'}</button>
          </div>
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}<ArrowRight /></Button>
      </form>
      <p className="mt-6 border-t border-border pt-5 text-center text-xs text-muted-foreground">No account yet? Ask your mentor or HOD.</p>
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
      navigate('/login', { state: { reset: true } })
    } catch (err) {
      setError(errorText(err, 'The password could not be changed.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthLayout>
      <PanelHeading
        icon={<KeyRound className="size-5" />}
        title="Reset your password"
        text={step === 'email' ? 'We will email you a 6-digit code. It is valid for 30 seconds.' : `Enter the code sent to ${email}.`}
      />
      {step === 'email' ? (
        <form className="mt-8 flex flex-col gap-5" onSubmit={sendCode} noValidate>
          <Field label="Email address" htmlFor={`${id}-email`}>
            <Input id={`${id}-email`} type="email" autoComplete="username" placeholder="you@college.edu" value={email} onChange={e => setEmail(e.target.value)} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" size="lg" disabled={pending}>{pending ? 'Sending…' : 'Send code'}<ArrowRight /></Button>
        </form>
      ) : (
        <form className="mt-8 flex flex-col gap-5" onSubmit={reset} noValidate>
          {info && <Notice>{info}</Notice>}
          <Field
            label="6-digit code"
            htmlFor={`${id}-code`}
            aside={
              <span className={secondsLeft > 0 ? 'text-xs tabular-nums text-muted-foreground' : 'text-xs text-destructive'} aria-live="polite">
                {secondsLeft > 0 ? `Expires in ${secondsLeft}s` : 'Code expired'}
              </span>
            }
          >
            <Input id={`${id}-code`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" className="text-center text-lg tracking-[0.5em] tabular-nums" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="New password" htmlFor={`${id}-pw`}>
            <Input id={`${id}-pw`} type="password" autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={e => setPassword(e.target.value)} />
          </Field>
          <Field label="Confirm new password" htmlFor={`${id}-pw2`}>
            <Input id={`${id}-pw2`} type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" size="lg" disabled={pending || secondsLeft <= 0}>{pending ? 'Saving…' : 'Change password'}</Button>
          <Button type="button" variant="outline" disabled={pending || secondsLeft > 0} onClick={() => sendCode()}>
            {secondsLeft > 0 ? `Send a new code in ${secondsLeft}s` : 'Send a new code'}
          </Button>
        </form>
      )}
      <Link to="/login" className="mt-6 flex items-center justify-center gap-2 border-t border-border pt-5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" />Back to sign in
      </Link>
    </AuthLayout>
  )
}
