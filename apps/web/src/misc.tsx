// Timetable, Courses and Profile, built from the Figma components (no Figma screens exist for them).
import { BookOpen, CalendarDays, ChevronRight, KeyRound, LogOut, Mail } from 'lucide-react'
import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { DAYS, cn, hhmm, isoDay, todayIso, useLoad, roleLabel, type Course, type Timetable } from './lib'
import { useSession } from './session'
import { Hero, Screen } from './shell'
import { Avatar, Button, Card, DetailRow, Notice, RoleTag, SectionCard, Segmented, Skeleton } from './ui'

const classLine = (c: { branch_section: string; semester: number; batch: string; hall: string | null }) =>
  `${c.branch_section} · Sem ${c.semester} · Batch ${c.batch} · Hall ${c.hall ?? '–'}`

export function TimetablePage() {
  const { cls } = useSession()
  const tt = useLoad<Timetable>(`/classes/${cls.id}/timetable`)
  const todayDay = isoDay(todayIso())
  const [day, setDay] = useState(String(todayDay <= 6 ? todayDay : 1))
  const byCell = new Map((tt.data?.slots ?? []).map(s => [`${s.day_of_week}:${s.period_no}`, s.subject]))
  const periods = tt.data?.periods ?? []

  return (
    <Screen hero={<Hero title="Class timetable" subtitle={`${classLine(cls)} · w.e.f. ${cls.effective_from}`} />}>
      {tt.loading && <Skeleton className="h-72" />}
      {tt.error && <Notice tone="error">{tt.error}</Notice>}
      {tt.data && (
        <>
          {/* Mobile: one day at a time */}
          <div className="grid gap-4 lg:hidden">
            <Segmented label="Day" value={day} options={DAYS.map(d => ({ value: String(d.day), label: d.label }))} onChange={setDay} />
            <Card className="p-2">
              <ul>
                {periods.map((p, i) => (
                  <li key={p.period_no}>
                    {i > 0 && periods[i - 1].end_time < p.start_time && (
                      <p className="mx-2 my-1 rounded-tag bg-muted py-1 text-center text-caption font-bold text-label">Break {hhmm(periods[i - 1].end_time)}–{hhmm(p.start_time)}</p>
                    )}
                    <div className="flex items-center gap-3 rounded-input px-2 py-2.5">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full action-circle text-[14px] font-semibold text-black">{p.period_no}</span>
                      <span className="min-w-0 flex-1 text-[16px] leading-5 font-medium text-black">{byCell.get(`${day}:${p.period_no}`) ?? '–'}</span>
                      <span className="text-small font-semibold tabular-nums text-muted-foreground">{hhmm(p.start_time)}–{hhmm(p.end_time)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          {/* Desktop: the whole week */}
          <Card className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse text-body">
              <thead>
                <tr className="border-b border-border text-left text-small text-label">
                  <th scope="col" className="px-4 py-3 font-bold">Period</th>
                  {DAYS.map(d => (
                    <th key={d.day} scope="col" className="px-4 py-3 font-bold">
                      {d.label}{d.day === todayDay && <span className="ml-1.5 rounded-[4px] bg-[#0a66c2] px-1.5 py-0.5 text-[10px] text-white">Today</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {periods.map((p, i) => (
                  <Fragment key={p.period_no}>
                    {i > 0 && periods[i - 1].end_time < p.start_time && (
                      <tr className="border-b border-border bg-muted/70">
                        <td className="px-4 py-1.5 text-caption font-bold tabular-nums text-label">{hhmm(periods[i - 1].end_time)}–{hhmm(p.start_time)}</td>
                        <td colSpan={DAYS.length} className="px-4 py-1.5 text-center text-caption font-bold text-label">Break</td>
                      </tr>
                    )}
                    <tr className="border-b border-border last:border-0">
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        <span className="block font-bold">Period {p.period_no}</span>
                        <span className="block text-small tabular-nums text-muted-foreground">{hhmm(p.start_time)}–{hhmm(p.end_time)}</span>
                      </th>
                      {DAYS.map(d => (
                        <td key={d.day} className={cn('px-4 py-3 font-bold', d.day === todayDay && 'bg-primary-tint')}>{byCell.get(`${d.day}:${p.period_no}`) ?? '–'}</td>
                      ))}
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </Screen>
  )
}

export function CoursesPage() {
  const { cls } = useSession()
  const courses = useLoad<Course[]>(`/classes/${cls.id}/courses`)
  const list = courses.data ?? []
  const total = list.reduce((n, c) => n + c.hours_per_week, 0)
  const group = (title: string, rows: Course[]) => rows.length > 0 && (
    <SectionCard title={title}>
      <ul className="divide-y divide-border">
        {rows.map(c => (
          <li key={c.course_name} className="py-3 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {c.course_code && <p className="text-caption font-bold tracking-wide text-primary-ink">{c.course_code}</p>}
                <p className="text-[16px] leading-5 font-medium text-black">{c.course_name}</p>
              </div>
              <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-caption font-bold text-primary-ink">{c.hours_per_week} hrs</span>
            </div>
            <p className="mt-1 text-small font-medium text-muted-foreground">{c.staff_in_charge}</p>
            {c.supporting_staff && <p className="text-small font-medium text-muted-foreground">Supporting: {c.supporting_staff}</p>}
          </li>
        ))}
      </ul>
    </SectionCard>
  )
  return (
    <Screen hero={<Hero title="Courses" subtitle={classLine(cls)} />}>
      {courses.loading && <Skeleton className="h-72" />}
      {courses.error && <Notice tone="error">{courses.error}</Notice>}
      {courses.data && (
        <>
          {group('Courses', list.filter(c => c.category === 'course'))}
          {group('Others', list.filter(c => c.category === 'others'))}
          <Card className="flex items-center justify-between p-4 text-[16px] leading-5 font-medium text-black"><span>Total hours per week</span><span className="tabular-nums">{total}</span></Card>
        </>
      )}
    </Screen>
  )
}

export function ProfilePage() {
  const { user, cls, logout } = useSession()
  return (
    <Screen
      hero={
        <Hero>
          <div className="mt-2 flex items-center gap-4">
            <Avatar name={user.full_name} role={user.role} size={60} />
            <div className="min-w-0">
              <p className="truncate text-[18px] leading-[22px] font-medium text-black">{user.full_name}</p>
              <p className="truncate text-[14px] text-[#666666]">{user.email}</p>
            </div>
          </div>
        </Hero>
      }
    >
      <SectionCard title="Account" action={<RoleTag role={user.role} />}>
        <dl>
          <DetailRow label="Name" value={user.full_name} />
          <DetailRow label="Email" value={user.email} />
          <DetailRow label="Role" value={roleLabel(user.role)} />
          <DetailRow label="Department" value={cls.department} />
          {user.role === 'student' && <DetailRow label="Class" value={`${cls.branch_section} · Sem ${cls.semester}`} />}
        </dl>
      </SectionCard>
      <Card className="divide-y divide-border">
        {[
          { to: '/app/timetable', label: 'Class timetable', icon: <CalendarDays className="size-5" /> },
          { to: '/app/courses', label: 'Courses', icon: <BookOpen className="size-5" /> },
          { to: '/forgot-password', label: 'Change password', icon: <KeyRound className="size-5" /> },
        ].map(i => (
          <Link key={i.to} to={i.to} className="flex h-14 items-center gap-3 px-4 text-[16px] leading-5 font-medium text-black hover:bg-muted first:rounded-t-[16px] last:rounded-b-[16px]">
            <span className="text-primary">{i.icon}</span><span className="flex-1">{i.label}</span><ChevronRight className="size-4 text-label" />
          </Link>
        ))}
      </Card>
      <SupportCard email={user.email} role={roleLabel(user.role)} />
      <Button variant="danger" size="lg" onClick={logout}><LogOut />Sign out</Button>
    </Screen>
  )
}

/** Support and bug reports (owner, 2026-12-06). Opens the phone's email app with the address,
 *  a subject and the account filled in, so the support team knows who is writing. */
const SUPPORT_EMAIL = 'supportrepo@ruroxz.in'

function SupportCard({ email, role }: { email: string; role: string }) {
  const subject = 'Support / bug report - OD & Attendance'
  const body = `Account: ${email} (${role})\n\nWhat happened:\n\nSteps to reproduce:\n\n`
  const href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  return (
    <SectionCard title="Help & support">
      <p className="px-1 text-[14px] leading-5 text-[#666666]">For help, or to report a bug, email the support team.</p>
      <a href={href} className="mt-3 flex h-14 items-center gap-3 rounded-[12px] bg-[#f2faff] px-4 hover:bg-[#e8f4ff]">
        <Mail className="size-5 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] leading-5 font-medium text-black">Email support</span>
          <span className="block truncate text-[13px] text-[#0369a1]">{SUPPORT_EMAIL}</span>
        </span>
        <ChevronRight className="size-4 text-label" />
      </a>
    </SectionCard>
  )
}
