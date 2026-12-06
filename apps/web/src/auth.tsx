// Mobile sign in and forgot password, copied from the Apnaschool ONBOARDING FLOW (Figma node 2:15596):
// "Android Compact - 41" (log in), "- 46" (enter your email), "- 50" (verify code), "- 54" (new password).
// Only the look is copied. Left out on purpose: Google/Facebook/Apple sign in, Sign Up, the
// organisation-account link (none of these exist here). Owner rule: the code lives 30 s, so the code
// and the new password are on one screen instead of two.
import { ChevronLeft, Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api, cn, errorText, setToken, type User } from './lib'

/** Must match OTP_TTL_SECONDS in apps/api/src/reset.rs. */
const OTP_SECONDS = 30

/* Figma values: Manrope; text #212121; label 14/500; input 1 px #cccccc, radius 12, 46 high;
 * button #0a66c2, radius 12, 46 high, 16/600 white; link #0a66c2. */
const inputBox = 'flex h-[46px] items-center gap-2.5 rounded-[12px] border border-[#cccccc] bg-white px-4 focus-within:border-[#0a66c2] focus-within:ring-2 focus-within:ring-[#0a66c2]/20'
const inputCls = 'h-full min-w-0 flex-1 bg-transparent text-[16px] text-[#212121] outline-none placeholder:text-[#94969a]'
const primaryBtn = 'h-[46px] w-full cursor-pointer rounded-[12px] bg-[#0a66c2] text-[16px] font-semibold text-white hover:bg-[#0959a9] disabled:cursor-default disabled:opacity-60'

function Page({ back, children }: { back?: string; children: ReactNode }) {
  return (
    <div className="font-manrope min-h-dvh bg-white px-4 pt-[max(16px,env(safe-area-inset-top))] pb-8 text-[#212121]">
      <div className="mx-auto max-w-[420px]">
        {back ? (
          <Link to={back} aria-label="Back" className="-ml-2 grid size-10 place-items-center rounded-full hover:bg-[#f5f5f5]"><ChevronLeft className="size-6" strokeWidth={1.6} /></Link>
        ) : <div className="h-10" />}
        {children}
      </div>
    </div>
  )
}

function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return <label htmlFor={htmlFor} className="mb-2 block text-[14px] font-medium">{children}</label>
}

function ErrorText({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-[12px] bg-[#fdecec] px-4 py-3 text-[14px] font-medium text-[#b3261e]">{children}</p>
}

function PasswordInput({ id, value, onChange, placeholder, autoComplete }: { id: string; value: string; onChange: (v: string) => void; placeholder?: string; autoComplete: string }) {
  const [show, setShow] = useState(false)
  return (
    <div className={inputBox}>
      <Lock className="size-[18px] shrink-0 text-[#94969a]" strokeWidth={1.6} />
      <input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} placeholder={placeholder} className={inputCls} value={value} onChange={e => onChange(e.target.value)} />
      <button type="button" className="grid size-8 cursor-pointer place-items-center text-[#5f6368]" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow(v => !v)}>
        {show ? <Eye className="size-[18px]" strokeWidth={1.6} /> : <EyeOff className="size-[18px]" strokeWidth={1.6} />}
      </button>
    </div>
  )
}

export function LoginPage({ onLogin }: { onLogin: (u: User) => void }) {
  const id = useId()
  const navigate = useNavigate()
  const resetDone = (useLocation().state as { reset?: boolean } | null)?.reset
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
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
      setError(errorText(err, 'Log in failed.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <Page>
      <h1 className="mt-14 text-center text-[28px] leading-9 font-bold">Welcome back</h1>
      <p className="mt-3 text-center text-[16px]">Log in to OD &amp; Attendance</p>
      <form className="mt-12 flex flex-col" onSubmit={submit} noValidate aria-busy={pending}>
        {resetDone && <p role="status" className="mb-5 rounded-[12px] bg-[#e8f5e9] px-4 py-3 text-[14px] font-medium text-[#1b5e20]">Password changed. Log in with the new password.</p>}
        <Label htmlFor={`${id}-email`}>Email</Label>
        <div className={inputBox}>
          <Mail className="size-[18px] shrink-0 text-[#94969a]" strokeWidth={1.6} />
          <input id={`${id}-email`} type="email" inputMode="email" autoComplete="username" placeholder="you@college.edu" className={inputCls} value={email} onChange={e => setEmail(e.target.value)} readOnly={pending} />
        </div>
        <div className="mt-5"><Label htmlFor={`${id}-pw`}>Password</Label></div>
        <PasswordInput id={`${id}-pw`} value={password} onChange={setPassword} placeholder="Enter your password" autoComplete="current-password" />
        <Link to="/forgot-password" className="mt-3 self-end text-[14px] font-medium text-[#0a66c2] hover:underline">Forgot password?</Link>
        {error && <div className="mt-5"><ErrorText>{error}</ErrorText></div>}
        <button type="submit" className={cn(primaryBtn, 'mt-10')} disabled={pending}>{pending ? 'Logging in…' : 'Log In'}</button>
      </form>
      <p className="mt-16 text-center text-[14px] text-[#4d4d4d]">No account? Ask your mentor or HOD.</p>
    </Page>
  )
}

/** Six boxes for the code, as in Figma "Verify Your Email". Paste fills all boxes. */
function CodeBoxes({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const digits = value.padEnd(6, ' ').slice(0, 6).split('')
  function set(i: number, d: string) {
    const next = digits.slice()
    next[i] = d || ' '
    onChange(next.join('').trimEnd())
  }
  return (
    <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={el => { refs.current[i] = el }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          maxLength={1}
          value={d.trim()}
          className="h-[50px] w-[50px] min-w-0 rounded-[12px] border border-[#cccccc] text-center text-[24px] font-medium text-[#212121] outline-none focus:border-[#0a66c2] focus:ring-2 focus:ring-[#0a66c2]/20"
          onChange={e => {
            const v = e.target.value.replace(/\D/g, '')
            if (v.length > 1) { onChange(v.slice(0, 6)); refs.current[Math.min(v.length, 6) - 1]?.focus(); return }
            set(i, v)
            if (v) refs.current[i + 1]?.focus()
          }}
          onKeyDown={e => { if (e.key === 'Backspace' && !d.trim()) refs.current[i - 1]?.focus() }}
          onPaste={e => { const v = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6); if (v) { e.preventDefault(); onChange(v); refs.current[v.length - 1]?.focus() } }}
        />
      ))}
    </div>
  )
}

export function ForgotPasswordPage() {
  const id = useId()
  const navigate = useNavigate()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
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
      await api('/auth/forgot-password', { body: { email: email.trim() } })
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
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit code from the email.')
    if (password.length < 8) return setError('The new password must be at least 8 characters.')
    setPending(true)
    setError('')
    try {
      await api('/auth/reset-password', { body: { email: email.trim(), code, new_password: password } })
      setToken(null)
      navigate('/login', { state: { reset: true } })
    } catch (err) {
      setError(errorText(err, 'The password could not be changed.'))
    } finally {
      setPending(false)
    }
  }

  if (step === 'email') {
    return (
      <Page back="/login">
        <h1 className="mt-6 text-[28px] leading-9 font-bold">Enter Your Email</h1>
        <p className="mt-1 text-[16px] text-[#4d4d4d]">Enter your email address and we’ll send you a code to reset your password. The code is valid for 30 seconds.</p>
        <form className="mt-8 flex flex-col" onSubmit={sendCode} noValidate>
          <Label htmlFor={`${id}-email`}>Email</Label>
          <div className={inputBox}>
            <Mail className="size-[18px] shrink-0 text-[#94969a]" strokeWidth={1.6} />
            <input id={`${id}-email`} type="email" inputMode="email" autoComplete="username" placeholder="you@college.edu" className={inputCls} value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          {error && <div className="mt-5"><ErrorText>{error}</ErrorText></div>}
          <button type="submit" className={cn(primaryBtn, 'mt-10')} disabled={pending}>{pending ? 'Sending…' : 'Send Code'}</button>
        </form>
      </Page>
    )
  }

  return (
    <Page back="/login">
      <h1 className="mt-6 text-[28px] leading-9 font-bold">Verify Your Email</h1>
      <p className="mt-1 text-[16px] text-[#4d4d4d]">If an account exists, we’ve sent a 6-digit code to {email}</p>
      <form className="mt-8 flex flex-col" onSubmit={reset} noValidate>
        <CodeBoxes value={code} onChange={v => { setCode(v); setError('') }} />
        <p className={cn('mt-4 text-center text-[14px]', secondsLeft > 0 ? 'text-[#4d4d4d]' : 'font-semibold text-[#b3261e]')} aria-live="polite">
          {secondsLeft > 0 ? `Enter the code within ${secondsLeft} s` : 'The code has expired. Send a new one.'}
        </p>
        <div className="mt-8"><Label htmlFor={`${id}-pw`}>New Password</Label></div>
        <PasswordInput id={`${id}-pw`} value={password} onChange={setPassword} placeholder="New password" autoComplete="new-password" />
        <p className="mt-2 text-[14px] text-[#94969a]">At least 8 characters</p>
        {error && <div className="mt-5"><ErrorText>{error}</ErrorText></div>}
        <button type="submit" className={cn(primaryBtn, 'mt-8')} disabled={pending || secondsLeft <= 0}>{pending ? 'Saving…' : 'Reset Password'}</button>
        <p className="mt-4 text-center text-[14px] text-[#4d4d4d]">
          Didn’t receive the code?{' '}
          <button type="button" className="cursor-pointer font-semibold text-[#0a66c2] underline disabled:cursor-default disabled:text-[#94969a] disabled:no-underline" disabled={pending || secondsLeft > 0} onClick={() => sendCode()}>
            {secondsLeft > 0 ? `RESEND in ${secondsLeft} s` : 'RESEND'}
          </button>
        </p>
      </form>
    </Page>
  )
}
