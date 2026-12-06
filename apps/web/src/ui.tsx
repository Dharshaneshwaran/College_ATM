// Mobile design-system components, in the look of the Apnaschool TEACHER FLOW (Figma
// P4IDJmhwxUZ51nP4NYpLx0, 2:4278): buttons from "Apply New Leave" (CANCEL / SUBMIT LEAVE, r6,
// 57 px, upper case 12.4/700, #0e69c4), flat #fafafa fields with a 14 px #777 label, white cards
// with a 1 px #f0f0f0 line and r16 ("Period Detail View"), and #e8faff r6 pills ("Pending").
// The desktop layout has its own components in ./desktop.
import { cva, type VariantProps } from 'class-variance-authority'
import { ArrowUpRight, CalendarDays, ChevronRight } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn, initials, type OdStatus, type Role } from './lib'

/* ---------- Buttons: one height per size, Figma radius 16 ---------- */
const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap font-bold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-[#0e69c4] text-white hover:bg-[#0b5aa8]',
        outline: 'border border-[#0e69c4] bg-white text-[#0e69c4] hover:bg-[#f2faff]',
        danger: 'border border-[#d9a3a3] bg-white text-[#b3261e] hover:bg-[#fdecec]',
        secondary: 'border border-[#9a9a9a] bg-white text-[#666666] hover:bg-[#fafafa]',
        ghost: 'text-foreground hover:bg-muted',
        link: 'text-primary hover:underline underline-offset-4',
      },
      size: {
        lg: 'h-[57px] rounded-[6px] px-5 text-[12.4px] tracking-wide uppercase', // teacher SUBMIT LEAVE
        md: 'h-11 rounded-[6px] px-4 text-[12.4px] tracking-wide uppercase',
        sm: 'h-[26px] rounded-[8px] px-4 text-[12px] font-medium',            // teacher "View"
        icon: 'size-11 rounded-full',
        inline: 'h-auto p-0 text-body',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

export function Button({ className, variant, size, ...props }: ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />
}

/* ---------- Form controls: teacher "Apply New Leave" fields (flat #fafafa, 16 px #242426 text) ---------- */
export const controlCls =
  'w-full min-w-0 rounded-[12px] border border-transparent bg-[#fafafa] px-4 text-[16px] text-[#242426] outline-none transition-colors placeholder:text-[#9a9a9a] hover:border-[#e6e6e6] focus-visible:border-[#0a66c2] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0a66c2]/15 aria-[invalid=true]:border-[#b3261e] disabled:opacity-60'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(controlCls, 'h-[50px]', className)} {...props} />
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(controlCls, 'h-[50px] cursor-pointer', className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(controlCls, 'min-h-[88px] py-3 leading-5', className)} {...props} />
}

export function Field({ label, htmlFor, error, hint, aside, children }: { label: string; htmlFor: string; error?: string; hint?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[14px] leading-5 text-[#777777]">{label}</label>
        {aside}
      </div>
      {children}
      {hint && <p className="text-small text-label">{hint}</p>}
      {error && <p className="text-small font-medium text-danger">{error}</p>}
    </div>
  )
}

/* ---------- Surfaces ---------- */
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('rounded-[16px] border border-[#f0f0f0] bg-white', className)} {...props} />
}

/** Section: a 16/500 title above a white card (teacher "Period Date & Time", "Other Details"). */
export function SectionCard({ title, action, className, children }: { title: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[16px] leading-5 font-medium text-black">{title}</h2>
        {action}
      </div>
      <Card className={cn('p-3', className)}>{children}</Card>
    </section>
  )
}

/** Teacher detail row ("Notes   Revision for chp 3"): label 14 #777, value 15/500 black. */
export function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <dt className="shrink-0 text-[14px] leading-5 text-[#777777]">{label}</dt>
      <dd className="min-w-0 text-right text-[15px] leading-5 font-medium break-words text-black">{value}</dd>
    </div>
  )
}

export function Notice({ tone = 'neutral', children }: { tone?: 'neutral' | 'error' | 'success'; children: ReactNode }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-[12px] px-4 py-3 text-[14px]',
        tone === 'neutral' && 'bg-primary-tint text-primary-ink',
        tone === 'error' && 'bg-danger-soft text-danger',
        tone === 'success' && 'bg-success-soft text-success',
      )}
    >
      {children}
    </p>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-[16px] bg-[#f0f0f0]', className)} />
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <Card className="p-8 text-center text-[14px] text-[#777777]">{children}</Card>
}

/* ---------- Status Pill: one label and colour per status (Figma used three names for "mentor approved") ---------- */
const OD_STATUS: Record<OdStatus, { label: string; cls: string; dot: string }> = {
  submitted: { label: 'Waiting for mentor', cls: 'bg-warning-soft text-warning', dot: 'bg-warning' },
  mentor_approved: { label: 'Waiting for HOD', cls: 'bg-[#e8faff] text-[#0369a1]', dot: '' },
  approved: { label: 'Approved', cls: 'bg-success-soft text-success', dot: 'bg-success' },
  rejected: { label: 'Rejected', cls: 'bg-danger-soft text-danger', dot: 'bg-danger' },
  cancelled: { label: 'Cancelled', cls: 'bg-muted text-label', dot: 'bg-label' },
}

export function StatusPill({ status }: { status: OdStatus }) {
  const s = OD_STATUS[status]
  return (
    <span className={cn('inline-flex shrink-0 items-center rounded-[6px] px-3 py-1 text-[12px] font-medium whitespace-nowrap', s.cls)}>{s.label}</span>
  )
}

/* ---------- Person Card / role tag / avatar ---------- */
// Owner: blue for every role. Mentor and HOD differ by the tag text only.
const ROLE_STYLE: Record<Role, { tag: string; avatar: string; label: string }> = {
  student: { tag: 'bg-[#e8faff] text-[#0369a1]', avatar: 'bg-[#0a66c2]', label: 'Student' },
  mentor: { tag: 'bg-[#e8faff] text-[#0369a1]', avatar: 'bg-[#0a66c2]', label: 'Mentor' },
  hod: { tag: 'bg-[#e8faff] text-[#0369a1]', avatar: 'bg-[#0a66c2]', label: 'HOD' },
}


export function Avatar({ name, role, size = 52, text }: { name: string; role: Role; size?: number; text?: string }) {
  return (
    <span className={cn('grid shrink-0 place-items-center rounded-full font-extrabold text-white', ROLE_STYLE[role].avatar)} style={{ width: size, height: size, fontSize: size * 0.33 }} aria-hidden>
      {text ?? initials(name)}
    </span>
  )
}

export function RoleTag({ role }: { role: Role }) {
  return <span className={cn('rounded-tag px-2 py-1 text-[10px] leading-3 font-bold tracking-wide uppercase', ROLE_STYLE[role].tag)}>{ROLE_STYLE[role].label}</span>
}

export function PersonCard({ name, role, line, email }: { name: string; role: Role; line: string; email?: string }) {
  return (
    <Card className="flex items-center gap-3 p-3.5">
      <Avatar name={name} role={role} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-title font-bold">{name}</p>
        <p className="mt-0.5 truncate text-small font-medium text-muted-foreground">{line}</p>
        {email && <p className={cn('mt-0.5 truncate text-small font-semibold', 'text-[#0369a1]')}>{email}</p>}
      </div>
      <RoleTag role={role} />
    </Card>
  )
}

/* ---------- Request Card ---------- */
export function RequestCard({ title, meta, status, dates, actionLabel = 'View', onClick }: { title: string; meta: string; status: OdStatus; dates: string; actionLabel?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="block w-full min-w-0 cursor-pointer rounded-[12px] bg-gradient-to-b from-[#f5fbff] to-white p-3 text-left shadow-[0_4px_10px_rgba(0,0,0,0.06)] ring-1 ring-[#f0f0f0] hover:ring-[#cfecff]">
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 truncate text-[16px] leading-5 text-black">{title}</span>
        <StatusPill status={status} />
      </span>
      <span className="mt-1 block truncate text-[12px] leading-4 text-[#666666]">{meta}</span>
      <span className="mt-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[14px] font-medium text-[#0a66c2] tabular-nums"><CalendarDays className="size-4" />{dates}</span>
        <span className="flex items-center text-[12px] font-medium text-[#0369a1]">{actionLabel}<ChevronRight className="size-4" /></span>
      </span>
    </button>
  )
}

/* ---------- Stat Card (teacher dashboard "Today's Attendance": #e1f3ff -> #fff, r12) ---------- */
export function StatCard({ value, label, sub, onClick }: { value: ReactNode; label: string; sub?: string; onClick?: () => void }) {
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block text-[16px] leading-5 text-black">{label}</span>
          {sub && <span className="mt-1 block truncate text-[12px] leading-4 text-[#666666]">{sub}</span>}
        </span>
        {onClick && <ArrowUpRight className="size-3.5 shrink-0 text-[#333333]" />}
      </span>
      <span className="mt-6 block text-[24px] leading-[29px] font-medium text-[#333333] tabular-nums">{value}</span>
    </>
  )
  const cls = 'stat-tint block min-w-0 flex-1 rounded-[12px] p-3 text-left'
  return onClick ? <button type="button" onClick={onClick} className={cn(cls, 'cursor-pointer')}>{body}</button> : <div className={cls}>{body}</div>
}

/** Teacher quick action: 70 px circle (#f5fbff -> #cfecff, #0357ee ring), icon, 10.9/500 #666 label. */
export function QuickAction({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-[73px] shrink-0 cursor-pointer flex-col items-center gap-2">
      <span className="action-circle grid h-[70px] w-[73px] place-items-center rounded-full text-black [&_svg]:size-8">{icon}</span>
      <span className="text-[11px] leading-[13px] font-medium text-[#666666]">{label}</span>
    </button>
  )
}

/** Teacher list row ("Casual Leave: 5/12  [View]"): title, sub line, outline button, bottom line. */
export function ListRow({ title, sub, action, onClick, right }: { title: ReactNode; sub?: ReactNode; action?: string; onClick?: () => void; right?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 border-b border-[#dadada] pb-3">
      <div className="min-w-0">
        <p className="truncate text-[16px] leading-5 font-medium text-black">{title}</p>
        {sub && <p className="mt-1 truncate text-[12px] leading-4 text-[#666666]">{sub}</p>}
      </div>
      {right}
      {action && onClick && (
        <button type="button" onClick={onClick} className="h-[26px] shrink-0 cursor-pointer rounded-[8px] border border-[#090909] px-6 text-[12px] font-medium text-black hover:bg-[#f5f9f9]">
          {action}
        </button>
      )}
    </div>
  )
}

/* ---------- Desktop page header ---------- */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-h2 font-extrabold">{title}</h1>
        {subtitle && <p className="mt-1 text-body font-medium text-label">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

/* ---------- Segmented control (login role tabs, list filters) ---------- */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-2 p-px">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('h-10 min-w-0 flex-1 cursor-pointer rounded-[15px] px-1 text-[13px] font-medium transition-colors', value === o.value ? 'bg-[#146ec7] text-white' : 'bg-white text-[#24252c] shadow-[0_4px_32px_rgba(0,0,0,0.04)] ring-1 ring-black/5 hover:bg-[#f2faff]')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
