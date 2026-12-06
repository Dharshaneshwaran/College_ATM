// Design-system components. Each one mirrors a component in the Figma "Components" frame
// (Input Field, Button/Primary|Outline|Danger, Detail Row, Status Pill, Person Card,
// Request Card, Stat Card, Bottom Nav) and is used by both the desktop and the mobile layout.
import { cva, type VariantProps } from 'class-variance-authority'
import { ArrowUpRight, CalendarDays, ChevronRight } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn, type OdStatus, type Role } from './lib'

/* ---------- Buttons: one height per size, Figma radius 16 ---------- */
const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap font-bold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-white shadow-primary hover:bg-primary-hover',
        outline: 'border-2 border-primary bg-card text-primary hover:bg-primary-tint',
        danger: 'bg-danger-soft text-danger hover:bg-[#fecaca]',
        secondary: 'border border-border bg-card text-foreground hover:bg-muted',
        ghost: 'text-foreground hover:bg-muted',
        link: 'text-primary hover:underline underline-offset-4',
      },
      size: {
        lg: 'h-[52px] rounded-button px-5 text-title',     // Figma Button/* (52 high)
        md: 'h-11 rounded-input px-4 text-body',           // 44 px: comfortable touch target
        sm: 'h-9 rounded-[12px] px-3 text-small',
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

/* ---------- Form controls: Figma Input Field (label 12/600 #475569, box 50 high, radius 14) ---------- */
export const controlCls =
  'w-full min-w-0 rounded-input border-[1.5px] border-border bg-card px-4 text-[14px] font-medium text-foreground outline-none transition-colors placeholder:font-medium placeholder:text-muted-foreground hover:border-[#cbd5e1] focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 aria-[invalid=true]:border-danger-solid disabled:opacity-60'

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
        <label htmlFor={htmlFor} className="text-small font-semibold text-label">{label}</label>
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
  return <div className={cn('rounded-card bg-card shadow-card', className)} {...props} />
}

/** Card with the Figma section title (4 px accent bar + 15/700 title). */
export function SectionCard({ title, action, className, children }: { title: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <Card className={cn('p-4', className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2.5 text-title font-bold">
          <span className="h-4 w-1 rounded-full bg-primary" aria-hidden />{title}
        </h2>
        {action}
      </div>
      {children}
    </Card>
  )
}

/** Figma Detail Row: label 13/500 muted left, value 13/700 ink right. */
export function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-body">
      <dt className="shrink-0 font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-bold break-words">{value}</dd>
    </div>
  )
}

export function Notice({ tone = 'neutral', children }: { tone?: 'neutral' | 'error' | 'success'; children: ReactNode }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-input px-4 py-3 text-body font-medium',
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
  return <div className={cn('animate-pulse rounded-card bg-[#e2e8f0]', className)} />
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <Card className="p-8 text-center text-body font-medium text-muted-foreground">{children}</Card>
}

/* ---------- Status Pill: one label and colour per status (Figma used three names for "mentor approved") ---------- */
const OD_STATUS: Record<OdStatus, { label: string; cls: string; dot: string }> = {
  submitted: { label: 'Waiting for mentor', cls: 'bg-warning-soft text-warning', dot: 'bg-warning' },
  mentor_approved: { label: 'Waiting for HOD', cls: 'bg-primary-soft text-primary-ink', dot: 'bg-primary-ink' },
  approved: { label: 'Approved', cls: 'bg-success-soft text-success', dot: 'bg-success' },
  rejected: { label: 'Rejected', cls: 'bg-danger-soft text-danger', dot: 'bg-danger' },
  cancelled: { label: 'Cancelled', cls: 'bg-muted text-label', dot: 'bg-label' },
}

export function StatusPill({ status }: { status: OdStatus }) {
  const s = OD_STATUS[status]
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-bold whitespace-nowrap', s.cls)}>
      <span className={cn('size-1.5 rounded-full', s.dot)} aria-hidden />{s.label}
    </span>
  )
}

/* ---------- Person Card / role tag / avatar ---------- */
const ROLE_STYLE: Record<Role, { tag: string; avatar: string; label: string }> = {
  student: { tag: 'bg-primary-soft text-primary-ink', avatar: 'bg-primary', label: 'Student' },
  mentor: { tag: 'bg-mentor-soft text-mentor', avatar: 'bg-mentor-solid', label: 'Mentor' },
  hod: { tag: 'bg-hod-soft text-hod', avatar: 'bg-hod-solid', label: 'HOD' },
}

function initials(name: string) {
  const parts = name.replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '').split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?'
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
        {email && <p className={cn('mt-0.5 truncate text-small font-semibold', role === 'student' ? 'text-primary-ink' : role === 'mentor' ? 'text-mentor' : 'text-hod')}>{email}</p>}
      </div>
      <RoleTag role={role} />
    </Card>
  )
}

/* ---------- Request Card ---------- */
export function RequestCard({ title, meta, status, dates, actionLabel = 'View', onClick }: { title: string; meta: string; status: OdStatus; dates: string; actionLabel?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="block w-full cursor-pointer rounded-card bg-card p-4 text-left shadow-card transition-shadow hover:shadow-[0_6px_20px_rgba(15,23,41,0.12)]">
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 text-title font-bold">{title}</span>
        <StatusPill status={status} />
      </span>
      <span className="mt-3 block truncate text-small font-medium text-muted-foreground">{meta}</span>
      <span className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
        <span className="flex items-center gap-2 text-body font-bold tabular-nums"><CalendarDays className="size-4 text-primary" />{dates}</span>
        <span className="flex items-center text-body font-bold text-primary">{actionLabel}<ChevronRight className="size-4" /></span>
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
          <span className="block truncate text-[16px] leading-5 text-black">{label}</span>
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
    <div className="flex items-center justify-between gap-3 border-b border-[#dadada] pb-3">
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
    <div role="tablist" aria-label={label} className="flex rounded-[18px] bg-card p-1 shadow-card">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('h-10 flex-1 cursor-pointer rounded-[14px] text-body font-bold transition-colors', value === o.value ? 'bg-primary text-white' : 'text-label hover:bg-muted')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
