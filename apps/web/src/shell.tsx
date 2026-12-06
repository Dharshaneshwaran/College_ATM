// App shell. Mobile (< lg): Figma layout with the blue hero and the fixed Bottom Nav.
// Desktop (>= lg): the same screens in a centred column, with a sidebar instead of the bottom nav.
import { BookOpen, CalendarDays, ChevronLeft, ClipboardCheck, FileText, Home, LogOut, User as UserIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { AttendancePage } from './attendance'
import { HomePage } from './home'
import { cn, useLoad, type ClassInfo, type User } from './lib'
import { CoursesPage, ProfilePage, TimetablePage } from './misc'
import { NewOdPage, OdDetailPage, OdListPage } from './od'
import { SessionContext, useSession, type Session } from './session'
import { Avatar, Notice, RoleTag, Skeleton } from './ui'

/** College logo slot from Figma ("SNS Logo"). Shows apps/web/public/logo.png if it exists. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex h-12 w-[104px] items-center justify-center overflow-hidden rounded-[12px] bg-white', className)}>
      <img src="/logo.png" alt="College logo" className="h-full w-full object-contain p-1.5" onError={e => { e.currentTarget.style.display = 'none' }} />
    </span>
  )
}

/** Blue hero header used by every screen (Figma "Hero" frame: gradient, 32 px bottom radius). */
export function Hero({ title, subtitle, back, children }: { title?: ReactNode; subtitle?: ReactNode; back?: string | (() => void); children?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="hero rounded-b-screen px-5 pt-[max(20px,env(safe-area-inset-top))] pb-6 lg:mt-6 lg:rounded-card lg:px-8 lg:pt-7">
      <Logo className="lg:hidden" />
      {title && (
        <div className="mt-6 flex items-center gap-3.5 lg:mt-0">
          {back && (
            <button
              type="button"
              aria-label="Back"
              onClick={() => (typeof back === 'string' ? navigate(back) : back())}
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-white/20 hover:bg-white/30"
            >
              <ChevronLeft className="size-5" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-h2 font-extrabold">{title}</h1>
            {subtitle && <p className="mt-0.5 text-small font-medium text-white/90">{subtitle}</p>}
          </div>
        </div>
      )}
      {children}
    </header>
  )
}

/** Hero for the dashboards: greeting, name, role tag, avatar, and stat cards. */
export function GreetingHero({ greeting, name, tag, children }: { greeting: string; name: string; tag: string; children?: ReactNode }) {
  const { user } = useSession()
  return (
    <Hero>
      <div className="mt-6 flex items-end justify-between gap-3 lg:mt-0">
        <div className="min-w-0">
          <p className="text-body font-medium text-white/90">{greeting}</p>
          <p className="mt-1 truncate text-h2 font-extrabold">{name}</p>
          <span className="mt-2 inline-block rounded-tag bg-white/20 px-2.5 py-1 text-[10px] leading-3 font-bold tracking-wide uppercase">{tag}</span>
        </div>
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-body font-extrabold text-primary">
          {user.full_name.replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '').split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase()}
        </span>
      </div>
      {children && <div className="mt-5 flex gap-2.5">{children}</div>}
    </Hero>
  )
}

/** Screen body: Figma side padding 20, gap 16. An action bar (Submit, Approve / Reject) covers the\n *  bottom nav, as in the Figma New OD and Review screens, which have no bottom nav. */
export function Screen({ hero, children, bar }: { hero: ReactNode; children: ReactNode; bar?: ReactNode }) {
  return (
    <div className={cn('mx-auto w-full max-w-[960px] lg:px-8', bar ? 'pb-32' : 'pb-28 lg:pb-10')}>
      {hero}
      <div className="flex flex-col gap-4 px-5 pt-5 lg:px-0 lg:pt-6">{children}</div>
      {bar && (
        <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-[24px] bg-card px-5 pt-3 shadow-bar pb-safe lg:left-[264px]">
          <div className="mx-auto flex max-w-[896px] gap-3">{bar}</div>
        </div>
      )}
    </div>
  )
}

function navItems(user: User) {
  const reviewer = user.role !== 'student'
  return [
    { to: '/app', end: true, label: 'Home', icon: Home, mobile: true },
    { to: '/app/od', label: reviewer ? 'Approvals' : 'Requests', icon: FileText, mobile: true },
    { to: '/app/attendance', label: 'Attendance', icon: ClipboardCheck, mobile: true },
    { to: '/app/timetable', label: 'Timetable', icon: CalendarDays, mobile: false },
    { to: '/app/courses', label: 'Courses', icon: BookOpen, mobile: false },
    { to: '/app/profile', label: 'Profile', icon: UserIcon, mobile: true },
  ]
}

function Sidebar({ user, cls, logout }: Session) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-border bg-card p-4 lg:flex">
      <div className="hero flex items-center gap-3 rounded-[18px] p-3">
        <Logo className="h-10 w-[72px]" />
        <div className="min-w-0">
          <p className="truncate text-body font-extrabold">OD &amp; Attendance</p>
          <p className="truncate text-caption font-medium text-white/90">{cls.branch_section} · {cls.academic_year}</p>
        </div>
      </div>
      <nav className="mt-5 grid gap-1" aria-label="Main">
        {navItems(user).map(({ to, end, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('flex h-11 items-center gap-3 rounded-input px-3 text-body font-semibold text-label hover:bg-muted', isActive && 'bg-primary-tint text-primary-ink')}>
            <Icon className="size-[18px]" />{label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto flex items-center gap-3 rounded-[18px] border border-border p-3">
        <Avatar name={user.full_name} role={user.role} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-bold">{user.full_name}</p>
          <RoleTag role={user.role} />
        </div>
        <button type="button" onClick={logout} aria-label="Sign out" title="Sign out" className="grid size-10 cursor-pointer place-items-center rounded-full text-label hover:bg-muted">
          <LogOut className="size-[18px]" />
        </button>
      </div>
    </aside>
  )
}

/** Figma Bottom Nav: white bar, 4 tabs, active tab blue. "Alerts" is replaced by "Attendance":
 *  notifications are not built, and attendance had no place in the Figma screens. */
function BottomNav({ user }: { user: User }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 rounded-t-[24px] bg-card shadow-bar pb-safe lg:hidden">
      <ul className="mx-auto flex max-w-[480px] justify-between px-6 pt-3">
        {navItems(user).filter(i => i.mobile).map(({ to, end, label, icon: Icon }) => (
          <li key={to}>
            <NavLink to={to} end={end} className={({ isActive }) => cn('flex min-w-14 flex-col items-center gap-1 text-caption font-bold', isActive ? 'text-primary' : 'text-label')}>
              <Icon className="size-[22px]" strokeWidth={1.8} />{label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function AppShell({ user, onLogout }: { user: User; onLogout: () => void }) {
  const classes = useLoad<ClassInfo[]>('/classes')
  const cls = classes.data?.[0]
  if (classes.loading) return <div className="p-5"><Skeleton className="h-64" /></div>
  if (classes.error) return <div className="p-5"><Notice tone="error">{classes.error}</Notice></div>
  if (!cls) return <div className="p-5"><Notice>No class has been set up yet.</Notice></div>
  const session = { user, cls, logout: onLogout }
  return (
    <SessionContext.Provider value={session}>
      <Sidebar {...session} />
      <div className="min-h-dvh lg:pl-[264px]">
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="od" element={<OdListPage />} />
          <Route path="od/new" element={user.role === 'student' ? <NewOdPage /> : <Navigate to="/app/od" replace />} />
          <Route path="od/:id" element={<OdDetailPage />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="timetable" element={<TimetablePage />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      </div>
      <BottomNav user={user} />
    </SessionContext.Provider>
  )
}
