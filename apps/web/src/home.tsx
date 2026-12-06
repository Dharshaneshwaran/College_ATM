// Home dashboards from Figma: "Student · 2 Home", "Mentor · 1 Dashboard", "HOD · 1 Dashboard".
// Rows the database has no data for (register no., phone, CGPA, staff ID, mentees) are left out
// rather than filled with made-up values.
import { BookOpen, CalendarDays, ChevronRight, ClipboardCheck, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { countMarks, fmtRange, greeting, todayIso, useLoad, type MyRecord, type OdRequest, type Staff, type Student } from './lib'
import { useSession } from './session'
import { GreetingHero, Screen } from './shell'
import { Button, DetailRow, EmptyState, Notice, PersonCard, RequestCard, SectionCard, Skeleton, StatCard } from './ui'

export function HomePage() {
  const { user } = useSession()
  return user.role === 'student' ? <StudentHome /> : user.role === 'mentor' ? <MentorHome /> : <HodHome />
}

const yearLabel = (y: number) => ['I', 'II', 'III', 'IV', 'V'][y - 1] ?? String(y)

function SectionTitle({ title, to, action = 'View all' }: { title: string; to?: string; action?: string }) {
  return (
    <div className="mt-1 flex items-center justify-between">
      <h2 className="text-heading font-bold">{title}</h2>
      {to && <Link to={to} className="text-body font-bold text-primary hover:underline">{action}</Link>}
    </div>
  )
}

function QuickLinks({ items }: { items: { to: string; label: string; text: string; icon: ReactNode }[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {items.map(i => (
        <Link key={i.to} to={i.to} className="flex items-center gap-3 rounded-card bg-card p-4 shadow-card hover:shadow-[0_6px_20px_rgba(15,23,41,0.12)]">
          <span className="grid size-10 shrink-0 place-items-center rounded-input bg-primary-tint text-primary">{i.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-title font-bold">{i.label}</span>
            <span className="block truncate text-small font-medium text-muted-foreground">{i.text}</span>
          </span>
          <ChevronRight className="size-4 text-label" />
        </Link>
      ))}
    </div>
  )
}

function RequestList({ list, empty, action }: { list: OdRequest[]; empty: string; action: string }) {
  const navigate = useNavigate()
  if (list.length === 0) return <EmptyState>{empty}</EmptyState>
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {list.map(r => (
        <RequestCard
          key={r.id}
          title={action === 'View' ? r.event_title : r.student_name}
          meta={action === 'View' ? [r.event_type, r.venue].filter(Boolean).join(' · ') : `${r.event_title} · ${r.venue}`}
          status={r.status}
          dates={fmtRange(r.from_date, r.to_date)}
          actionLabel={action}
          onClick={() => navigate(`/app/od/${r.id}`)}
        />
      ))}
    </div>
  )
}

function StudentHome() {
  const { user, cls } = useSession()
  const navigate = useNavigate()
  const ods = useLoad<OdRequest[]>('/od')
  const marks = useLoad<MyRecord[]>('/me/attendance')
  const staff = useLoad<Staff[]>('/staff')
  const list = ods.data ?? []
  const pending = list.filter(r => r.status === 'submitted' || r.status === 'mentor_approved').length
  const m = countMarks(marks.data ?? [])
  return (
    <Screen
      hero={
        <GreetingHero greeting={greeting()} name={user.full_name} tag={`Student · ${yearLabel(cls.year_of_study)} Year ${cls.branch_section}`}>
          <StatCard value={ods.data ? pending : '–'} label="Pending" />
          <StatCard value={ods.data ? list.filter(r => r.status === 'approved').length : '–'} label="Approved" />
          <StatCard value={ods.data ? list.length : '–'} label="Total ODs" />
        </GreetingHero>
      }
    >
      <SectionCard title="My details">
        <dl>
          <DetailRow label="Email" value={user.email} />
          <DetailRow label="Department" value={cls.department} />
          <DetailRow label="Year / Section" value={`${yearLabel(cls.year_of_study)} Year · ${cls.branch_section}`} />
          <DetailRow label="Semester" value={`${cls.semester} · ${cls.academic_year}`} />
          <DetailRow label="Periods attended" value={marks.data ? `${m.attended} of ${m.total} marked` : '–'} />
        </dl>
      </SectionCard>

      <SectionTitle title="My mentors & HOD" />
      {staff.loading && <Skeleton className="h-20" />}
      {staff.data && staff.data.length === 0 && <EmptyState>No mentor or HOD accounts yet.</EmptyState>}
      <div className="grid gap-3 md:grid-cols-2">
        {staff.data?.map(s => <PersonCard key={s.id} name={s.full_name} role={s.role} line={s.role === 'hod' ? `Head of Department · ${cls.department}` : `Mentor · ${cls.department}`} email={s.email} />)}
      </div>

      <Button size="lg" onClick={() => navigate('/app/od/new')}><Plus />New OD Request</Button>

      <SectionTitle title="My OD requests" to="/app/od" />
      {ods.loading && <Skeleton className="h-32" />}
      {ods.error && <Notice tone="error">{ods.error}</Notice>}
      {ods.data && <RequestList list={list.slice(0, 4)} empty="You have not made any OD requests yet." action="View" />}

      <QuickLinks items={[
        { to: '/app/attendance', label: 'My attendance', text: 'Marks for every period', icon: <ClipboardCheck className="size-5" /> },
        { to: '/app/timetable', label: 'Timetable', text: cls.branch_section, icon: <CalendarDays className="size-5" /> },
        { to: '/app/courses', label: 'Courses', text: 'Codes, hours and staff', icon: <BookOpen className="size-5" /> },
      ]} />
    </Screen>
  )
}

/** Decisions made at one level (mentor or hod), for the dashboard stat cards. */
function decided(list: OdRequest[], level: 'mentor' | 'hod', decision: 'approved' | 'rejected') {
  return list.filter(r => r.approvals.some(a => a.level === level && a.decision === decision)).length
}

function MentorHome() {
  const { user, cls } = useSession()
  const ods = useLoad<OdRequest[]>('/od')
  const list = ods.data ?? []
  const waiting = list.filter(r => r.status === 'submitted')
  return (
    <Screen
      hero={
        <GreetingHero greeting={greeting()} name={user.full_name} tag={`Mentor · ${cls.department}`}>
          <StatCard value={ods.data ? waiting.length : '–'} label="Pending" />
          <StatCard value={ods.data ? decided(list, 'mentor', 'approved') : '–'} label="Approved" />
          <StatCard value={ods.data ? decided(list, 'mentor', 'rejected') : '–'} label="Rejected" />
        </GreetingHero>
      }
    >
      <SectionCard title="Mentor details">
        <dl>
          <DetailRow label="Email" value={user.email} />
          <DetailRow label="Department" value={cls.department} />
          <DetailRow label="Class" value={cls.branch_section} />
          <DetailRow label="Academic year" value={cls.academic_year} />
        </dl>
      </SectionCard>
      <QuickLinks items={[
        { to: '/app/attendance', label: 'Mark attendance', text: 'Period by period', icon: <ClipboardCheck className="size-5" /> },
        { to: '/app/timetable', label: 'Timetable', text: cls.branch_section, icon: <CalendarDays className="size-5" /> },
        { to: '/app/courses', label: 'Courses', text: 'Codes, hours and staff', icon: <BookOpen className="size-5" /> },
      ]} />
      <SectionTitle title="Pending approvals" to="/app/od" />
      {ods.loading && <Skeleton className="h-32" />}
      {ods.error && <Notice tone="error">{ods.error}</Notice>}
      {ods.data && <RequestList list={waiting} empty="No requests are waiting for you." action="Review" />}
    </Screen>
  )
}

function HodHome() {
  const { user, cls } = useSession()
  const ods = useLoad<OdRequest[]>('/od')
  const staff = useLoad<Staff[]>('/staff')
  const students = useLoad<Student[]>(`/classes/${cls.id}/students`)
  const list = ods.data ?? []
  const waiting = list.filter(r => r.status === 'mentor_approved')
  const mentors = (staff.data ?? []).filter(s => s.role === 'mentor')
  const today = todayIso()
  const onOdToday = new Set(list.filter(r => r.status === 'approved' && r.from_date <= today && r.to_date >= today).map(r => r.student_id)).size
  return (
    <Screen
      hero={
        <GreetingHero greeting={greeting()} name={user.full_name} tag={`HOD · ${cls.department}`}>
          <StatCard value={ods.data ? waiting.length : '–'} label="Awaiting" />
          <StatCard value={ods.data ? decided(list, 'hod', 'approved') : '–'} label="Approved" />
          <StatCard value={ods.data ? decided(list, 'hod', 'rejected') : '–'} label="Rejected" />
        </GreetingHero>
      }
    >
      <SectionCard title="Department overview">
        <dl>
          <DetailRow label="Department" value={cls.department} />
          <DetailRow label="Total students" value={students.data?.length ?? '–'} />
          <DetailRow label="Mentors" value={staff.data ? mentors.length : '–'} />
          <DetailRow label="Students on OD today" value={ods.data ? onOdToday : '–'} />
        </dl>
      </SectionCard>
      <QuickLinks items={[
        { to: '/app/attendance', label: 'Mark attendance', text: 'Period by period', icon: <ClipboardCheck className="size-5" /> },
        { to: '/app/timetable', label: 'Timetable', text: cls.branch_section, icon: <CalendarDays className="size-5" /> },
        { to: '/app/courses', label: 'Courses', text: 'Codes, hours and staff', icon: <BookOpen className="size-5" /> },
      ]} />
      <SectionTitle title="Department mentors" />
      {staff.data && mentors.length === 0 && <EmptyState>No mentor accounts yet.</EmptyState>}
      <div className="grid gap-3 md:grid-cols-2">
        {mentors.map(s => <PersonCard key={s.id} name={s.full_name} role="mentor" line={`Mentor · ${cls.department}`} email={s.email} />)}
      </div>
      <SectionTitle title="Awaiting your approval" to="/app/od" />
      {ods.loading && <Skeleton className="h-32" />}
      {ods.error && <Notice tone="error">{ods.error}</Notice>}
      {ods.data && <RequestList list={waiting} empty="No requests are waiting for you." action="Review" />}
    </Screen>
  )
}
