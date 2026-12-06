// Signed-in pages. The shell follows TMM's ERP workspace: grid canvas, floating light nav panel,
// white top bar with the academic-year chip, cards with hairline borders.
import { BookOpen, CalendarDays, CheckCheck, ClipboardCheck, FileCheck, LogOut, Menu, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import {
  DAYS, api, cn, errorText, hhmm, isoDay, todayIso, useLoad,
  type ClassInfo, type Course, type RecordView, type Status, type Student, type Timetable, type User,
} from '../lib'
import { OdPage } from './od'
import { Button, Card, Notice, PageHeader, Skeleton } from './ui'

const ROLE_LABEL = { student: 'Student', mentor: 'Mentor', hod: 'HOD' } as const

export function AppShell({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [open, setOpen] = useState(false)
  const classes = useLoad<ClassInfo[]>('/classes')
  const cls = classes.data?.[0]
  const canMark = user.role === 'mentor' || user.role === 'hod'
  const nav = [
    { to: '/app/timetable', label: 'Timetable', icon: CalendarDays },
    ...(canMark ? [{ to: '/app/attendance', label: 'Mark attendance', icon: ClipboardCheck }] : []),
    { to: '/app/od', label: canMark ? 'OD approvals' : 'OD requests', icon: FileCheck },
    { to: '/app/courses', label: 'Courses', icon: BookOpen },
  ]

  const panel = (
    <nav className="flex h-full w-[248px] flex-col rounded-xl border border-border bg-card p-3">
      <div className="flex items-center gap-2 px-2 py-2">
        <span className="grid size-8 place-items-center rounded-md bg-primary text-xs font-semibold text-white">CA</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">College Attendance</p>
          <p className="truncate text-xs text-muted-foreground">{cls ? cls.branch_section : 'AI & DS'}</p>
        </div>
      </div>
      <p className="mt-4 px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Menu</p>
      <ul className="mt-1 grid gap-0.5">
        {nav.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              onClick={() => setOpen(false)}
              className={({ isActive }) => cn('flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[#4f4f4f] hover:bg-muted', isActive && 'bg-nav-active font-medium text-[#1d1d1d]')}
            >
              <Icon className="size-4" />{label}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex items-center gap-2 border-t border-border px-2 pt-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">{user.full_name.slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.full_name}</p>
          <p className="truncate text-xs text-muted-foreground">{ROLE_LABEL[user.role]} · {user.email}</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Sign out" title="Sign out" onClick={onLogout}><LogOut /></Button>
      </div>
    </nav>
  )

  return (
    <div className="canvas flex h-dvh gap-2 p-2">
      <div className="hidden lg:block">{panel}</div>
      {open && (
        <div className="fixed inset-0 z-40 flex bg-black/30 p-2 lg:hidden" onClick={() => setOpen(false)}>
          <div onClick={e => e.stopPropagation()}>{panel}</div>
          <Button variant="outline" size="icon" className="ml-2" aria-label="Close navigation" onClick={() => setOpen(false)}><X /></Button>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card">
        <header className="flex h-[58px] shrink-0 items-center gap-4 border-b border-border px-4 lg:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setOpen(true)}><Menu /></Button>
          {cls && <span className="text-sm font-medium">{cls.department}</span>}
          {cls && (
            <span className="ml-auto hidden h-9 items-center gap-2 rounded-[5px] border border-border px-3 text-sm text-[#4f4f4f] md:flex">
              <CalendarDays className="size-3.5" />Academic Year : {cls.academic_year}
            </span>
          )}
        </header>
        <main className="flex-1 overflow-y-auto bg-[#fafafa] p-4 lg:p-6">
          {classes.error && <Notice tone="error">{classes.error}</Notice>}
          {classes.loading && <Skeleton className="h-64" />}
          {classes.data && !cls && <Notice>No class has been set up yet.</Notice>}
          {cls && (
            <Routes>
              <Route path="timetable" element={<TimetablePage cls={cls} />} />
              <Route path="courses" element={<CoursesPage cls={cls} />} />
              <Route path="od" element={<OdPage user={user} cls={cls} />} />
              {canMark && <Route path="attendance" element={<AttendancePage cls={cls} />} />}
              <Route path="*" element={<Navigate to="/app/timetable" replace />} />
            </Routes>
          )}
        </main>
      </div>
    </div>
  )
}

function classLine(c: ClassInfo) {
  return `${c.branch_section} · Year ${c.year_of_study} · Sem ${c.semester} · Batch ${c.batch} · Hall ${c.hall ?? '—'} · w.e.f. ${c.effective_from}`
}

function TimetablePage({ cls }: { cls: ClassInfo }) {
  const tt = useLoad<Timetable>(`/classes/${cls.id}/timetable`)
  return (
    <div className="space-y-5">
      <PageHeader title="Class timetable" subtitle={classLine(cls)} />
      {tt.loading && <Skeleton className="h-80" />}
      {tt.error && <Notice tone="error">{tt.error}</Notice>}
      {tt.data && <TimetableGrid tt={tt.data} />}
    </div>
  )
}

/** Periods down, Mon–Sat across, as in TMM's WeeklyTimetableGrid. Gaps between periods are shown as breaks. */
function TimetableGrid({ tt }: { tt: Timetable }) {
  const byCell = new Map(tt.slots.map(s => [`${s.day_of_week}:${s.period_no}`, s.subject]))
  const today = isoDay(todayIso())
  const rows: ReactNode[] = []
  tt.periods.forEach((p, i) => {
    const prev = tt.periods[i - 1]
    if (prev && prev.end_time < p.start_time) {
      rows.push(
        <tr key={`gap-${p.period_no}`} className="border-b border-border">
          <th scope="row" className="px-3 py-1.5 text-left text-xs font-normal tabular-nums text-muted-foreground">{hhmm(prev.end_time)}–{hhmm(p.start_time)}</th>
          <td colSpan={DAYS.length} className="bg-muted/60 px-3 py-1.5 text-center text-xs text-muted-foreground">Break</td>
        </tr>,
      )
    }
    rows.push(
      <tr key={p.period_no} className="border-b border-border last:border-0">
        <th scope="row" className="px-3 py-2.5 text-left font-normal">
          <span className="block font-medium">Period {p.period_no}</span>
          <span className="block text-xs tabular-nums text-muted-foreground">{hhmm(p.start_time)}–{hhmm(p.end_time)}</span>
        </th>
        {DAYS.map(({ day }) => (
          <td key={day} className={cn('px-3 py-2.5 align-top font-medium', day === today && 'bg-[#fafafa]')}>
            {byCell.get(`${day}:${p.period_no}`) ?? <span className="text-muted-foreground">—</span>}
          </td>
        ))}
      </tr>,
    )
  })
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th scope="col" className="px-3 py-2.5 font-medium">Period</th>
            {DAYS.map(({ day, label }) => (
              <th key={day} scope="col" className="px-3 py-2.5 font-medium">{label}{day === today && <span className="ml-1.5 rounded bg-primary px-1.5 py-0.5 text-[10px] text-white">Today</span>}</th>
            ))}
          </tr>
        </thead>
        <tbody>{rows}</tbody>
      </table>
    </Card>
  )
}

function CoursesPage({ cls }: { cls: ClassInfo }) {
  const courses = useLoad<Course[]>(`/classes/${cls.id}/courses`)
  const list = courses.data ?? []
  const total = list.reduce((n, c) => n + c.hours_per_week, 0)
  const section = (title: string, rows: Course[]) =>
    rows.length > 0 && (
      <>
        <tr className="border-b border-border bg-muted/60"><th colSpan={5} scope="colgroup" className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">{title}</th></tr>
        {rows.map(c => (
          <tr key={c.course_name} className="border-b border-border align-top">
            <td className="px-4 py-2.5 tabular-nums text-muted-foreground">{c.course_code ?? '—'}</td>
            <td className="px-4 py-2.5 font-medium">{c.course_name}</td>
            <td className="px-4 py-2.5 text-center tabular-nums">{c.hours_per_week}</td>
            <td className="px-4 py-2.5">{c.staff_in_charge}</td>
            <td className="px-4 py-2.5 text-muted-foreground">{c.supporting_staff ?? '—'}</td>
          </tr>
        ))}
      </>
    )
  return (
    <div className="space-y-5">
      <PageHeader title="Courses" subtitle={classLine(cls)} />
      {courses.loading && <Skeleton className="h-80" />}
      {courses.error && <Notice tone="error">{courses.error}</Notice>}
      {courses.data && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Course code</th>
                <th className="px-4 py-2.5 font-medium">Course name</th>
                <th className="px-4 py-2.5 text-center font-medium">Hrs</th>
                <th className="px-4 py-2.5 font-medium">Staff in-charge</th>
                <th className="px-4 py-2.5 font-medium">Tutorial / Supporting staff</th>
              </tr>
            </thead>
            <tbody>
              {section('Courses', list.filter(c => c.category === 'course'))}
              {section('Others', list.filter(c => c.category === 'others'))}
              <tr><td colSpan={2} className="px-4 py-2.5 text-right font-medium">Total</td><td className="px-4 py-2.5 text-center font-semibold tabular-nums">{total}</td><td colSpan={2} /></tr>
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}

const CHOICES: { value: Status; label: string; active: string }[] = [
  { value: 'present', label: 'Present', active: 'border-emerald-600 bg-emerald-600 text-white' },
  { value: 'absent', label: 'Absent', active: 'border-destructive bg-destructive text-white' },
  { value: 'od', label: 'OD', active: 'border-[#1c1c1c] bg-[#1c1c1c] text-white' },
]

function AttendancePage({ cls }: { cls: ClassInfo }) {
  const [date, setDate] = useState(() => (todayIso() < cls.effective_from ? cls.effective_from : todayIso()))
  const tt = useLoad<Timetable>(`/classes/${cls.id}/timetable`)
  const students = useLoad<Student[]>(`/classes/${cls.id}/students`)
  const [reload, setReload] = useState(0)
  const records = useLoad<RecordView[]>(`/attendance?class_id=${cls.id}&date=${date}&r=${reload}`)
  const day = isoDay(date)
  const periods = useMemo(
    () => (tt.data ? tt.data.periods.filter(p => tt.data!.slots.some(s => s.day_of_week === day && s.period_no === p.period_no)) : []),
    [tt.data, day],
  )
  const [period, setPeriod] = useState<number | null>(null)
  const current = periods.find(p => p.period_no === period) ?? periods[0]
  const subject = tt.data?.slots.find(s => s.day_of_week === day && s.period_no === current?.period_no)?.subject

  return (
    <div className="space-y-5">
      <PageHeader title="Mark attendance" subtitle={classLine(cls)} />
      <Card className="flex flex-wrap items-end gap-4 p-4">
        <label className="grid gap-1.5 text-sm font-medium">
          Date
          <input type="date" min={cls.effective_from} value={date} onChange={e => e.target.value && setDate(e.target.value)} className="h-9 rounded-md border border-[#d4d4d4] bg-card px-3 text-sm" />
        </label>
        <div className="grid gap-1.5 text-sm font-medium">
          Period
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Period">
            {periods.map(p => {
              const s = tt.data?.slots.find(x => x.day_of_week === day && x.period_no === p.period_no)?.subject
              const marked = records.data?.some(r => r.period_no === p.period_no)
              return (
                <button
                  key={p.period_no}
                  type="button"
                  role="radio"
                  aria-checked={current?.period_no === p.period_no}
                  onClick={() => setPeriod(p.period_no)}
                  className={cn('cursor-pointer rounded-md border px-2.5 py-1.5 text-left text-xs', current?.period_no === p.period_no ? 'border-primary bg-primary text-white' : 'border-border bg-card hover:bg-muted')}
                >
                  <span className="block font-medium">P{p.period_no} · {s}</span>
                  <span className="block opacity-70">{hhmm(p.start_time)}–{hhmm(p.end_time)}{marked ? ' · marked' : ''}</span>
                </button>
              )
            })}
          </div>
        </div>
      </Card>
      {(tt.loading || students.loading) && <Skeleton className="h-64" />}
      {(tt.error || students.error) && <Notice tone="error">{tt.error ?? students.error}</Notice>}
      {tt.data && periods.length === 0 && <Notice>There are no periods on the timetable for {date}.</Notice>}
      {students.data && current && records.data && (
        <Sheet
          key={`${date}:${current.period_no}:${reload}`}
          classId={cls.id}
          date={date}
          periodNo={current.period_no}
          title={`Period ${current.period_no} · ${subject ?? ''} · ${hhmm(current.start_time)}–${hhmm(current.end_time)}`}
          students={students.data}
          saved={new Map(records.data.filter(r => r.period_no === current.period_no).map(r => [r.student_id, r.status]))}
          onSaved={() => setReload(n => n + 1)}
        />
      )}
    </div>
  )
}

/** Roster with Present / Absent / OD choices and one save, as in TMM's AttendanceSheet. */
function Sheet({ classId, date, periodNo, title, students, saved, onSaved }: {
  classId: number; date: string; periodNo: number; title: string; students: Student[]; saved: Map<number, Status>; onSaved: () => void
}) {
  const [draft, setDraft] = useState(() => new Map(saved))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const changed = students.filter(s => draft.get(s.id) && draft.get(s.id) !== saved.get(s.id))
  const count = (v: Status) => students.filter(s => draft.get(s.id) === v).length
  const unmarked = students.filter(s => !draft.get(s.id)).length
  const allPresent = students.length > 0 && students.every(s => draft.get(s.id) === 'present')

  async function save() {
    setPending(true)
    setError('')
    try {
      const res = await api<{ saved: number }>('/attendance', {
        body: { class_id: classId, date, period_no: periodNo, records: changed.map(s => ({ student_id: s.id, status: draft.get(s.id) })) },
      })
      setNotice(`Saved ${res.saved} record${res.saved === 1 ? '' : 's'}.`)
      onSaved()
    } catch (e) {
      setError(errorText(e, 'The attendance could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground" aria-live="polite">{count('present')} present · {count('absent')} absent · {count('od')} OD · {unmarked} not marked</p>
        </div>
        {students.length > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={pending || unmarked === 0} onClick={() => setDraft(d => new Map(students.map(s => [s.id, d.get(s.id) ?? 'present'] as const)))}>
              <CheckCheck />Mark rest present
            </Button>
            <Button size="sm" disabled={pending || changed.length === 0} onClick={save}>{pending ? 'Saving…' : `Save${changed.length ? ` (${changed.length})` : ''}`}</Button>
          </div>
        )}
      </div>
      {(error || notice) && <div className="px-4 pt-3">{error ? <Notice tone="error">{error}</Notice> : <Notice tone="success">{notice}</Notice>}</div>}
      {students.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">No students are in this class yet. Create them with <code>pnpm user:create</code>.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Email</th>
              <th className="px-4 py-2 font-medium">
                <label className="flex cursor-pointer items-center gap-2">
                  Status
                  <span className="flex items-center gap-1.5 rounded-md border border-border px-2 py-0.5 font-normal text-foreground">
                    <input
                      type="checkbox"
                      className="size-3.5 cursor-pointer accent-emerald-600"
                      checked={allPresent}
                      disabled={pending}
                      onChange={e => {
                        setNotice('')
                        // Checked: everyone Present. Unchecked: back to the saved marks.
                        setDraft(e.target.checked ? new Map(students.map(s => [s.id, 'present' as Status])) : new Map(saved))
                      }}
                    />
                    Select all present
                  </span>
                </label>
              </th>
            </tr>
          </thead>
          <tbody>
            {students.map(s => (
              <tr key={s.id} className="border-b border-border last:border-0">
                <td className="px-4 py-2 font-medium">{s.full_name}</td>
                <td className="px-4 py-2 text-muted-foreground">{s.email}</td>
                <td className="px-4 py-2">
                  <div role="radiogroup" aria-label={`Attendance of ${s.full_name}`} className="flex gap-1.5">
                    {CHOICES.map(c => (
                      <button
                        key={c.value}
                        type="button"
                        role="radio"
                        aria-checked={draft.get(s.id) === c.value}
                        disabled={pending}
                        onClick={() => { setNotice(''); setDraft(d => new Map(d).set(s.id, c.value)) }}
                        className={cn('cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors', draft.get(s.id) === c.value ? c.active : 'border-border bg-card hover:bg-muted')}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  )
}
