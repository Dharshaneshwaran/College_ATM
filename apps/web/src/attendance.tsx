// Attendance screens. Figma has none, so these are built only from the Figma components
// (Hero, Stat Card, Section Card, buttons, Bottom Nav) to match the OD screens.
import { CalendarDays, Check, ChevronDown, Clock, X } from 'lucide-react'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import {
  api, cn, countMarks, errorText, fmtDate, hhmm, isoDay, todayIso, useLoad,
  type MyRecord, type RecordView, type Status, type Student, type Timetable,
} from './lib'
import { useSession } from './session'
import { Hero, Screen } from './shell'
import { EmptyState, Notice, SectionCard, Skeleton, StatCard } from './ui'

const STATUS_STYLE: Record<Status, { label: string; chip: string }> = {
  present: { label: 'Present', chip: 'bg-success-soft text-success' },
  absent: { label: 'Absent', chip: 'bg-danger-soft text-danger' },
  od: { label: 'OD', chip: 'bg-primary-soft text-primary-ink' },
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

/* ---------------- Mentor / HOD: mark one period ----------------
 * Look copied from the Apnaschool teacher "Mark Attendance" screen (Figma 2:4520):
 *   date chips 64x84, r15, white with 0 4 32 rgba(0,0,0,.04), selected #146ec7; Lexend Deca
 *   (month 11, day 19/600, weekday 11); a #f2faff r16 box with a 14 px #777 label and a white
 *   field (used here for the period, since this app has one class); student rows r18.8 with
 *   0 5 40 rgba(0,0,0,.04), name 13.8 #6e6a7c, a blue clock line; small #e8faff r6.6 status chips,
 *   the chosen one white with a coloured 1 px ring (#009e65 present, #ff0000 absent); and the
 *   #0e69c4 r6 57 px "MARK ALL PRESENT" button (Inter 700 12.4, upper case).
 * Changes, on purpose: the third status is OD (Late / Half day are not decided, O-4); chips are
 * 24 px high instead of 20 so they meet the 24 px touch-target minimum (WCAG 2.2, 2.5.8); the
 * row checkbox only shows whether the student is marked; a Save button is added, because marks
 * are saved only when the user says so. */

const CHIP: Record<Status, { label: string; ring: string; icon: ReactNode }> = {
  present: { label: 'Present', ring: 'ring-[#009e65]', icon: <Check className="size-3.5 text-[#009e65]" strokeWidth={3} /> },
  absent: { label: 'Absent', ring: 'ring-[#ff0000]', icon: <X className="size-3.5 text-[#e00000]" strokeWidth={3} /> },
  od: { label: 'OD', ring: 'ring-[#0a66c2]', icon: <span className="text-[10px] leading-none font-bold text-primary-ink">OD</span> },
}

function shiftDate(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Five date chips with the chosen date in the middle, plus a calendar button for any other date. */
function DateChips({ value, min, onChange }: { value: string; min: string; onChange: (d: string) => void }) {
  const picker = useRef<HTMLInputElement>(null)
  const days = [-2, -1, 0, 1, 2].map(n => shiftDate(value, n))
  return (
    <div className="font-lexend">
    <div className="flex items-center gap-3" role="radiogroup" aria-label="Date">
      {days.map(d => {
        const date = new Date(`${d}T00:00:00`)
        const on = d === value
        return (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={fmtDate(d)}
            disabled={d < min}
            onClick={() => onChange(d)}
            className={cn('flex h-[84px] min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-[15px] disabled:cursor-default disabled:opacity-40', on ? 'bg-[#146ec7] text-white' : 'bg-white text-[#24252c] shadow-[0_4px_32px_rgba(0,0,0,0.04)] ring-1 ring-black/5')}
          >
            <span className="text-[11px] leading-[14px]">{MON[date.getMonth()]}</span>
            <span className="text-[19px] leading-6 font-semibold">{date.getDate()}</span>
            <span className="text-[11px] leading-[14px]">{WD[date.getDay()]}</span>
          </button>
        )
      })}
    </div>
      <label className="relative mt-2 ml-auto flex w-fit cursor-pointer items-center gap-1.5 rounded-[8px] px-2 py-1 text-[12px] font-medium text-primary hover:bg-[#f2faff]">
        <CalendarDays className="size-4" />Other date
        <input
          ref={picker}
          type="date"
          min={min}
          value={value}
          onChange={e => e.target.value && onChange(e.target.value)}
          onClick={() => picker.current?.showPicker?.()}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  )
}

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
    <Screen hero={<Hero back="/app" title="Mark Attendance" subtitle={`${cls.branch_section} · ${cls.academic_year}`} />}>
      <DateChips value={date} min={cls.effective_from} onChange={d => { setDate(d); setPeriod(null) }} />
      <div className="rounded-[16px] bg-[#f2faff] p-3 shadow-[inset_0_-1.2px_1.2px_rgba(150,161,172,0.12)]">
        <label htmlFor="att-period" className="block text-[14px] leading-5 text-[#777777]">Select Period</label>
        {tt.loading ? <Skeleton className="mt-2 h-11" /> : slots.length === 0 ? (
          <p className="mt-2 rounded-[8px] bg-white px-4 py-3 text-[15px] text-[#242426]">No periods on {fmtDate(date)}</p>
        ) : (
          <div className="relative mt-2">
            <select
              id="att-period"
              value={current?.period_no}
              onChange={e => setPeriod(Number(e.target.value))}
              className="h-11 w-full cursor-pointer appearance-none rounded-[8px] bg-white pr-10 pl-4 text-[16px] text-[#242426] outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            >
              {slots.map(p => {
                const marked = records.data?.some(r => r.period_no === p.period_no)
                return <option key={p.period_no} value={p.period_no}>{marked ? '✓ ' : ''}P{p.period_no} · {p.subject} · {hhmm(p.start_time)}–{hhmm(p.end_time)}</option>
              })}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-[#242426]" />
          </div>
        )}
      </div>
      {(students.loading || records.loading) && <Skeleton className="h-48" />}
      {(students.error || records.error) && <Notice tone="error">{students.error ?? records.error}</Notice>}
      {students.data && records.data && current && (
        <Sheet
          key={`${date}:${current.period_no}:${reload}`}
          classId={cls.id}
          date={date}
          periodNo={current.period_no}
          time={hhmm(current.start_time)}
          students={students.data}
          saved={new Map(records.data.filter(r => r.period_no === current.period_no).map(r => [r.student_id, r.status]))}
          onSaved={() => setReload(n => n + 1)}
        />
      )}
    </Screen>
  )
}

/** "09:05" -> "09:05 AM" (teacher row time format). */
function ampm(t: string) {
  const [h, m] = t.split(':').map(Number)
  return `${String(((h + 11) % 12) + 1).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

function Sheet({ classId, date, periodNo, time, students, saved, onSaved }: {
  classId: number; date: string; periodNo: number; time: string; students: Student[]; saved: Map<number, Status>; onSaved: () => void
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
      <p className="text-[12px] text-[#666666]" aria-live="polite">
        {count('present')} present · {count('absent')} absent · {count('od')} OD · {unmarked} not marked
      </p>
      <ul className="font-lexend grid gap-3">
        {students.map(s => {
          const v = draft.get(s.id)
          return (
            <li key={s.id} className="flex items-center gap-2 rounded-[18.8px] bg-white p-1.5 pr-2 shadow-[0_5px_40px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.03]">
              <span className="grid size-5 shrink-0 place-items-center rounded-[6.6px] bg-[#e8faff] text-[10px] text-[#5f33e1]" aria-hidden>{v ? '✓' : ''}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.8px] leading-[17px] text-[#6e6a7c]">{s.full_name}</p>
                <p className="mt-1.5 flex items-center gap-1 text-[8.5px] leading-[11px] font-medium text-primary">
                  <Clock className="size-[11px] fill-primary text-white" />{ampm(time)}
                </p>
              </div>
              <div role="radiogroup" aria-label={`Attendance of ${s.full_name}`} className="flex shrink-0 gap-1.5">
                {CHOICES.map(c => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={v === c}
                    aria-label={CHIP[c].label}
                    title={CHIP[c].label}
                    disabled={pending}
                    onClick={() => { setNotice(''); setDraft(d => new Map(d).set(s.id, c)) }}
                    className={cn('grid h-6 w-[30px] cursor-pointer place-items-center rounded-[6.6px]', v === c ? cn('bg-white ring-1', CHIP[c].ring) : 'bg-[#e8faff]')}
                  >
                    {CHIP[c].icon}
                  </button>
                ))}
              </div>
            </li>
          )
        })}
      </ul>
      <p className="text-[12px] text-label">✓ Present · ✕ Absent · OD On duty (counted as present)</p>
      {error && <Notice tone="error">{error}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}
      <button
        type="button"
        disabled={pending || allPresent}
        onClick={() => { setNotice(''); setDraft(new Map(students.map(s => [s.id, 'present' as Status]))) }}
        className="h-[57px] w-full cursor-pointer rounded-[6px] border-2 border-[#0e69c4] bg-white text-[12.4px] font-bold tracking-wide text-[#0e69c4] uppercase hover:bg-[#f2faff] disabled:cursor-default disabled:opacity-50"
      >
        Mark all present
      </button>
      <button
        type="button"
        disabled={pending || changed.length === 0}
        onClick={save}
        className="h-[57px] w-full cursor-pointer rounded-[6px] bg-[#0e69c4] text-[12.4px] font-bold tracking-wide text-white uppercase hover:bg-[#0b5aa8] disabled:cursor-default disabled:opacity-50"
      >
        {pending ? 'Saving…' : changed.length ? `Save attendance (${changed.length})` : 'No changes to save'}
      </button>
    </>
  )
}
