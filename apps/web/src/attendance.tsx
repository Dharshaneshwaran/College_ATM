// Attendance screens. Figma has none, so these are built only from the Figma components
// (Hero, Stat Card, Section Card, buttons, Bottom Nav) to match the OD screens.
import { useMemo, useState } from 'react'
import {
  api, cn, countMarks, errorText, fmtDate, hhmm, isoDay, todayIso, useLoad,
  type MyRecord, type RecordView, type Status, type Student, type Timetable,
} from './lib'
import { useSession } from './session'
import { Hero, Screen } from './shell'
import { Avatar, Button, Card, EmptyState, Field, Input, Notice, SectionCard, Skeleton, StatCard } from './ui'

const STATUS_STYLE: Record<Status, { label: string; short: string; on: string; chip: string }> = {
  present: { label: 'Present', short: 'P', on: 'bg-success text-white', chip: 'bg-success-soft text-success' },
  absent: { label: 'Absent', short: 'A', on: 'bg-danger-solid text-white', chip: 'bg-danger-soft text-danger' },
  od: { label: 'OD', short: 'OD', on: 'bg-primary text-white', chip: 'bg-primary-soft text-primary-ink' },
}
const CHOICES: Status[] = ['present', 'absent', 'od']

export function AttendancePage() {
  const { user } = useSession()
  return user.role === 'student' ? <MyAttendance /> : <MarkAttendance />
}

/* ---------------- Student: own marks ---------------- */

function MyAttendance() {
  const marks = useLoad<MyRecord[]>('/me/attendance')
  const m = countMarks(marks.data ?? [])
  const days = useMemo(() => {
    const map = new Map<string, MyRecord[]>()
    for (const r of marks.data ?? []) map.set(r.date, [...(map.get(r.date) ?? []), r])
    return [...map.entries()]
  }, [marks.data])

  return (
    <Screen
      hero={
        <Hero title="My attendance" subtitle="Periods marked by your mentor or HOD">
          <div className="mt-5 flex gap-2.5">
            <StatCard value={marks.data ? m.present : '–'} label="Present" />
            <StatCard value={marks.data ? m.od : '–'} label="On duty" />
            <StatCard value={marks.data ? m.absent : '–'} label="Absent" />
          </div>
        </Hero>
      }
    >
      <Notice>The attendance percentage and the 75% warning will appear once the college confirms how periods are counted.</Notice>
      {marks.loading && <Skeleton className="h-40" />}
      {marks.error && <Notice tone="error">{marks.error}</Notice>}
      {marks.data && days.length === 0 && <EmptyState>No attendance has been marked for you yet.</EmptyState>}
      <div className="grid gap-3 md:grid-cols-2">
        {days.map(([date, rows]) => (
          <SectionCard key={date} title={fmtDate(date)}>
            <ul className="grid gap-2">
              {rows.map(r => (
                <li key={r.period_no} className="flex items-center justify-between gap-3 text-body">
                  <span className="font-medium text-muted-foreground">Period {r.period_no}{r.subject ? ` · ${r.subject}` : ''}</span>
                  <span className={cn('rounded-full px-2.5 py-1 text-caption font-bold', STATUS_STYLE[r.status].chip)}>{STATUS_STYLE[r.status].label}</span>
                </li>
              ))}
            </ul>
          </SectionCard>
        ))}
      </div>
    </Screen>
  )
}

/* ---------------- Mentor / HOD: mark one period ---------------- */

function MarkAttendance() {
  const { cls } = useSession()
  const [date, setDate] = useState(() => (todayIso() < cls.effective_from ? cls.effective_from : todayIso()))
  const [period, setPeriod] = useState<number | null>(null)
  const [reload, setReload] = useState(0)
  const tt = useLoad<Timetable>(`/classes/${cls.id}/timetable`)
  const students = useLoad<Student[]>(`/classes/${cls.id}/students`)
  const records = useLoad<RecordView[]>(`/attendance?class_id=${cls.id}&date=${date}&r=${reload}`)
  const day = isoDay(date)
  const slots = useMemo(
    () => (tt.data ? tt.data.periods.flatMap(p => {
      const s = tt.data!.slots.find(x => x.day_of_week === day && x.period_no === p.period_no)
      return s ? [{ ...p, subject: s.subject }] : []
    }) : []),
    [tt.data, day],
  )
  const current = slots.find(p => p.period_no === period) ?? slots[0]

  return (
    <Screen hero={<Hero title="Mark attendance" subtitle={`${cls.branch_section} · ${cls.academic_year}`} />}>
      <SectionCard title="Date & period">
        <Field label="Date" htmlFor="att-date">
          <Input id="att-date" type="date" min={cls.effective_from} value={date} onChange={e => { if (e.target.value) { setDate(e.target.value); setPeriod(null) } }} />
        </Field>
        <p className="mt-4 mb-2 text-small font-semibold text-label">Period</p>
        {tt.loading && <Skeleton className="h-16" />}
        {tt.data && slots.length === 0 && <p className="text-body font-medium text-muted-foreground">No periods on the timetable for {fmtDate(date)}.</p>}
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Period">
          {slots.map(p => {
            const active = current?.period_no === p.period_no
            const marked = records.data?.some(r => r.period_no === p.period_no)
            return (
              <button
                key={p.period_no}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPeriod(p.period_no)}
                className={cn('min-w-[104px] shrink-0 cursor-pointer rounded-input border-[1.5px] px-3 py-2 text-left', active ? 'border-primary bg-primary text-white' : 'border-border bg-card hover:border-primary/40')}
              >
                <span className="block text-body font-bold">P{p.period_no} · {p.subject}</span>
                <span className={cn('block text-caption font-medium', active ? 'text-white/90' : 'text-muted-foreground')}>{hhmm(p.start_time)}–{hhmm(p.end_time)}{marked ? ' · marked' : ''}</span>
              </button>
            )
          })}
        </div>
      </SectionCard>
      {(students.loading || records.loading) && <Skeleton className="h-48" />}
      {(students.error || records.error) && <Notice tone="error">{students.error ?? records.error}</Notice>}
      {students.data && records.data && current && (
        <Sheet
          key={`${date}:${current.period_no}:${reload}`}
          classId={cls.id}
          date={date}
          periodNo={current.period_no}
          title={`Period ${current.period_no} · ${current.subject}`}
          students={students.data}
          saved={new Map(records.data.filter(r => r.period_no === current.period_no).map(r => [r.student_id, r.status]))}
          onSaved={() => setReload(n => n + 1)}
        />
      )}
    </Screen>
  )
}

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

  if (students.length === 0) return <EmptyState>No students are in this class yet.</EmptyState>

  return (
    <>
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-title font-bold">{title}</h2>
            <p className="mt-0.5 text-small font-medium text-muted-foreground" aria-live="polite">
              {count('present')} present · {count('absent')} absent · {count('od')} OD · {unmarked} not marked
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-input border-[1.5px] border-border px-3 py-2 text-body font-bold">
            <input
              type="checkbox"
              className="size-4 cursor-pointer accent-[#047857]"
              checked={allPresent}
              disabled={pending}
              onChange={e => { setNotice(''); setDraft(e.target.checked ? new Map(students.map(s => [s.id, 'present' as Status])) : new Map(saved)) }}
            />
            Select all present
          </label>
        </div>
      </Card>
      <ul className="grid gap-3 md:grid-cols-2">
        {students.map(s => (
          <li key={s.id}>
            <Card className="flex items-center gap-3 p-3.5">
              <Avatar name={s.full_name} role="student" size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-title font-bold">{s.full_name}</p>
                <p className="truncate text-small font-medium text-muted-foreground">{s.email}</p>
              </div>
              <div role="radiogroup" aria-label={`Attendance of ${s.full_name}`} className="flex shrink-0 gap-1 rounded-input bg-muted p-1">
                {CHOICES.map(c => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={draft.get(s.id) === c}
                    aria-label={STATUS_STYLE[c].label}
                    title={STATUS_STYLE[c].label}
                    disabled={pending}
                    onClick={() => { setNotice(''); setDraft(d => new Map(d).set(s.id, c)) }}
                    className={cn('h-9 min-w-10 cursor-pointer rounded-[10px] px-2 text-small font-extrabold transition-colors', draft.get(s.id) === c ? STATUS_STYLE[c].on : 'text-label hover:bg-card')}
                  >
                    {STATUS_STYLE[c].short}
                  </button>
                ))}
              </div>
            </Card>
          </li>
        ))}
      </ul>
      <p className="text-small font-medium text-label">P = Present · A = Absent · OD = On duty (counted as present)</p>
      {error && <Notice tone="error">{error}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}
      <Button size="lg" disabled={pending || changed.length === 0} onClick={save}>
        {pending ? 'Saving…' : changed.length ? `Save attendance (${changed.length})` : 'No changes to save'}
      </Button>
    </>
  )
}
