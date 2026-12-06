// Mobile app shell in the look of the Apnaschool TEACHER FLOW (Figma P4IDJmhwxUZ51nP4NYpLx0, 2:4278).
// Only the look is copied (owner): header, white sheet, cards, bottom nav. Desktop uses ./desktop.
//   Dashboard (2:4315): blue gradient header #0a66c2 -> #8dd1ff, 53 px avatar, "Hello, <name> 👋"
//     14/400 and the date 16/600 in white, a white sheet with 30 px top corners over the header.
//   Inner screens (2:4520 Mark Attendance): white page, a #f5f9f9 shape in the top-left corner,
//     back arrow and a 16/600 black title.
//   Bottom nav: white, 1 px #d7d7d7 top line, Plus Jakarta Sans 12, active #0a66c2.
import { ArrowLeft, ClipboardCheck, FileText, Home, User as UserIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { AttendancePage } from './attendance'
import { HomePage } from './home'
import { cn, useLoad, type ClassInfo, type User } from './lib'
import { CoursesPage, ProfilePage, TimetablePage } from './misc'
import { NewOdPage, OdDetailPage, OdListPage } from './od'
import { SessionContext } from './session'
import { Notice, Skeleton } from './ui'

/** Inner-screen header: grey corner shape, back arrow, title (teacher "Mark Attendance" screen). */
export function Hero({ title, subtitle, back, children }: { title?: ReactNode; subtitle?: ReactNode; back?: string | (() => void); children?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="relative overflow-hidden px-5 pt-[max(24px,env(safe-area-inset-top))] pb-2">
      <span className="pointer-events-none absolute -top-[190px] -left-[150px] h-[400px] w-[560px] rounded-[50%] bg-[#f5f9f9]" aria-hidden />
      <div className="relative flex items-center gap-3 pt-4">
        {back && (
          <button
            type="button"
            aria-label="Back"
            onClick={() => (typeof back === 'string' ? navigate(back) : back())}
            className="-ml-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-black/5"
          >
            <ArrowLeft className="size-6 text-black" strokeWidth={2} />
          </button>
        )}
        <div className="min-w-0">
          {title && <h1 className="text-[16px] leading-5 font-semibold text-black">{title}</h1>}
          {subtitle && <p className="mt-0.5 truncate text-small font-medium text-label">{subtitle}</p>}
        </div>
      </div>
      {children && <div className="relative">{children}</div>}
    </header>
  )
}

/** Dashboard header (teacher "dashboard"): gradient, avatar, greeting and date, then a white sheet. */
export function GreetingHero({ name, line }: { name: string; line: string; role?: User['role'] }) {
  return (
    <header className="hero relative h-[226px] px-[27px] pt-[max(48px,env(safe-area-inset-top))]">
      <div className="flex items-center gap-[9px] pt-4">
        <span className="grid size-[53px] shrink-0 place-items-center rounded-full bg-primary text-[17px] font-extrabold text-white ring-2 ring-white/70" aria-hidden>
          {name.replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '').split(/\s+/).filter(Boolean).map(p => p[0]).slice(0, 2).join('').toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[14px] leading-[17px]">Hello, {name} 👋</p>
          <p className="mt-1 truncate text-[16px] leading-[19px] font-semibold">{line}</p>
        </div>
      </div>
      <span className="absolute inset-x-0 bottom-0 h-[82px] rounded-t-[30px] bg-white" aria-hidden />
    </header>
  )
}

/** Screen body: 20 px sides, 16 px gaps. An action bar (Apply, Approve / Reject) covers the nav.
 *  `overlap`: the first card sits on the dashboard header (Figma: card at y 160, sheet at y 144). */
export function Screen({ hero, children, bar, overlap }: { hero: ReactNode; children: ReactNode; bar?: ReactNode; overlap?: boolean }) {
  return (
    <div className={cn('mx-auto w-full max-w-[520px] bg-white', bar ? 'pb-32' : 'pb-28')}>
      {hero}
      <div className={cn('relative flex flex-col gap-4 px-5', overlap ? '-mt-[66px]' : '-mt-2 pt-2')}>{children}</div>
      {bar && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#d7d7d7] bg-white px-5 pt-3 shadow-[0_-4px_10px_rgba(0,0,0,0.06)] pb-safe">
          <div className="mx-auto flex max-w-[480px] gap-3">{bar}</div>
        </div>
      )}
    </div>
  )
}

function navItems(user: User) {
  const reviewer = user.role !== 'student'
  return [
    { to: '/app', end: true, label: 'Home', icon: Home },
    { to: '/app/od', label: reviewer ? 'Approvals' : 'Requests', icon: FileText },
    { to: '/app/attendance', label: 'Attendance', icon: ClipboardCheck },
    { to: '/app/profile', label: 'Profile', icon: UserIcon },
  ]
}

/** Teacher bottom nav. Its tabs (Classes, Reports) are replaced by this app's own sections. */
function BottomNav({ user }: { user: User }) {
  return (
    <nav aria-label="Main" className="font-jakarta fixed inset-x-0 bottom-0 z-30 border-t border-[#d7d7d7] bg-white shadow-[0_4px_10px_rgba(0,0,0,0.1)] pb-safe">
      <ul className="mx-auto flex max-w-[480px] justify-between px-6 pt-2.5">
        {navItems(user).map(({ to, end, label, icon: Icon }) => (
          <li key={to} className="flex-1">
            <NavLink to={to} end={end} className={({ isActive }) => cn('flex flex-col items-center gap-[5px] text-[12px] leading-[19px]', isActive ? 'font-semibold text-primary' : 'text-nav-inactive')}>
              <Icon className="size-6" strokeWidth={1.6} />{label}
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
      <div className="min-h-dvh bg-white">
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
