// Home screens in the layout of the Apnaschool teacher "dashboard" (Figma 2:4315):
// gradient header with greeting + date, a white summary card with one blue button, a row of
// quick-action circles, two tinted stat cards, then a titled list with outline "View" buttons.
// Only the look is copied. The teacher screen's own content (homework, leave balance, absent
// notify, marks) is replaced by this app's data; nothing is shown that the database does not hold.
import { BookOpen, CalendarDays, ClipboardCheck, FilePlus2, FileText, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { countMarks, fmtRange, todayIso, useLoad, type MyRecord, type OdRequest, type RecordView, type Staff, type Student } from './lib'
import { useSession } from './session'
import { GreetingHero, Screen } from './shell'
import { EmptyState, ListRow, Notice, QuickAction, Skeleton, StatCard } from './ui'

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** Teacher header date format: "Wednesday, 8 Oct 2025". */
function longToday(d = new Date()) {
  return `${DAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`
}

export function HomePage() {
  const { user } = useSession()
  return user.role === 'student' ? <StudentHome /> : <StaffHome />
}

/** White summary card with a title, a status line and one blue button (teacher "Class 5A – Attendance"). */
function SummaryCard({ title, line, button, onClick }: { title: string; line: ReactNode; button: string; onClick: () => void }) {
  return (
    <div className="rounded-[14px] bg-white px-[14px] py-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[18px] leading-[22px] font-medium text-black">{title}</p>
          <p className="mt-1 text-[12px] leading-4 text-[#666666]">{line}</p>
        </div>
        <button type="button" onClick={onClick} className="h-6 shrink-0 cursor-pointer rounded-[4px] bg-primary px-3 text-[12px] font-medium text-white hover:bg-primary-hover">
          {button}
        </button>
      </div>
    </div>
  )
}

function ListSection({ title, action, onAction, children }: { title: string; action?: string; onAction?: () => void; children: ReactNode }) {
  return (
    <section className="mt-4">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h2 className="text-[18px] leading-[26px] text-[#0a0a0a]">{title}</h2>
        {action && onAction && (
          <button type="button" onClick={onAction} className="h-7 shrink-0 cursor-pointer rounded-[8px] bg-[#e8faff] px-7 text-[11px] font-medium text-primary-ink hover:bg-[#d6f4ff]">
            {action}
          </button>
        )}
      </div>
      <div className="grid min-w-0 gap-5 [&>*]:min-w-0">{children}</div>
    </section>
  )
}

function OdRows({ list, staff, empty }: { list: OdRequest[]; staff: boolean; empty: string }) {
  const navigate = useNavigate()
  if (list.length === 0) return <EmptyState>{empty}</EmptyState>
  return (
    <>
      {list.map(r => (
        <ListRow
          key={r.id}
          title={staff ? r.student_name : r.event_title}
          sub={`${fmtRange(r.from_date, r.to_date)} · ${staff ? r.event_title : r.venue}`}
          action={staff ? 'Review' : 'View'}
          onClick={() => navigate(`/app/od/${r.id}`)}
        />
      ))}
    </>
  )
}

function StudentHome() {
  const { user, cls } = useSession()
  const navigate = useNavigate()
  const ods = useLoad<OdRequest[]>('/od')
  const marks = useLoad<MyRecord[]>('/me/attendance')
  const list = ods.data ?? []
  const m = countMarks(marks.data ?? [])
  const open = list.filter(r => r.status === 'submitted' || r.status === 'mentor_approved').length
  return (
    <Screen overlap hero={<GreetingHero name={user.full_name} line={longToday()} role={user.role} />}>
      <SummaryCard
        title={`${cls.branch_section} – Attendance`}
        line={marks.data ? <>{m.attended} periods attended <span className="text-[#dadada]">•</span> <span className="text-[#b3261e]">{m.absent} absent</span></> : 'Loading…'}
        button="View"
        onClick={() => navigate('/app/attendance')}
      />
      <div className="no-scrollbar -mx-5 flex gap-[30px] overflow-x-auto px-5 py-2">
        <QuickAction label="Attendance" icon={<ClipboardCheck strokeWidth={1.4} />} onClick={() => navigate('/app/attendance')} />
        <QuickAction label="New OD" icon={<FilePlus2 strokeWidth={1.4} />} onClick={() => navigate('/app/od/new')} />
        <QuickAction label="Timetable" icon={<CalendarDays strokeWidth={1.4} />} onClick={() => navigate('/app/timetable')} />
        <QuickAction label="Courses" icon={<BookOpen strokeWidth={1.4} />} onClick={() => navigate('/app/courses')} />
      </div>
      <div className="flex gap-5">
        <StatCard label="OD requests" sub="In progress" value={ods.data ? open : '–'} onClick={() => navigate('/app/od')} />
        <StatCard label="OD approved" sub="All time" value={ods.data ? list.filter(r => r.status === 'approved').length : '–'} onClick={() => navigate('/app/od')} />
      </div>
      <ListSection title="My OD requests" action="Apply" onAction={() => navigate('/app/od/new')}>
        {ods.loading && <Skeleton className="h-24" />}
        {ods.error && <Notice tone="error">{ods.error}</Notice>}
        {ods.data && <OdRows list={list.slice(0, 4)} staff={false} empty="You have not applied for OD yet." />}
      </ListSection>
    </Screen>
  )
}

/** Mentor and HOD home. The HOD's list is requests the mentor approved; the mentor's is new ones. */
function StaffHome() {
  const { user, cls } = useSession()
  const navigate = useNavigate()
  const hod = user.role === 'hod'
  const today = todayIso()
  const ods = useLoad<OdRequest[]>('/od')
  const students = useLoad<Student[]>(`/classes/${cls.id}/students`)
  const marks = useLoad<RecordView[]>(`/attendance?class_id=${cls.id}&date=${today}`)
  const staff = useLoad<Staff[]>(hod ? '/staff' : null)
  const list = ods.data ?? []
  const waiting = list.filter(r => r.status === (hod ? 'mentor_approved' : 'submitted'))
  const periodsMarked = new Set((marks.data ?? []).map(r => r.period_no)).size
  const absentToday = new Set((marks.data ?? []).filter(r => r.status === 'absent').map(r => r.student_id)).size
  const onOdToday = new Set(list.filter(r => r.status === 'approved' && r.from_date <= today && r.to_date >= today).map(r => r.student_id)).size
  const mentors = (staff.data ?? []).filter(s => s.role === 'mentor').length

  return (
    <Screen overlap hero={<GreetingHero name={user.full_name} line={longToday()} role={user.role} />}>
      <SummaryCard
        title={`${cls.branch_section} – Attendance`}
        line={students.data && marks.data
          ? <>{students.data.length} students <span className="text-[#dadada]">•</span> {periodsMarked} periods marked today <span className="text-[#dadada]">•</span> <span className="text-[#b3261e]">{absentToday} absent</span></>
          : 'Loading…'}
        button="Mark Attendance"
        onClick={() => navigate('/app/attendance')}
      />
      <div className="no-scrollbar -mx-5 flex gap-[30px] overflow-x-auto px-5 py-2">
        <QuickAction label="Attendance" icon={<ClipboardCheck strokeWidth={1.4} />} onClick={() => navigate('/app/attendance')} />
        <QuickAction label="Approvals" icon={<FileText strokeWidth={1.4} />} onClick={() => navigate('/app/od')} />
        <QuickAction label="Timetable" icon={<CalendarDays strokeWidth={1.4} />} onClick={() => navigate('/app/timetable')} />
        <QuickAction label="Courses" icon={<BookOpen strokeWidth={1.4} />} onClick={() => navigate('/app/courses')} />
        <QuickAction label="Profile" icon={<UserRound strokeWidth={1.4} />} onClick={() => navigate('/app/profile')} />
      </div>
      <div className="flex gap-5">
        <StatCard label="Waiting for you" sub="OD requests" value={ods.data ? waiting.length : '–'} onClick={() => navigate('/app/od')} />
        {hod
          ? <StatCard label="On OD today" sub={staff.data ? `${mentors} mentor${mentors === 1 ? '' : 's'}` : 'Students'} value={ods.data ? onOdToday : '–'} />
          : <StatCard label="Absent today" sub="Students" value={marks.data ? absentToday : '–'} onClick={() => navigate('/app/attendance')} />}
      </div>
      <ListSection title={hod ? 'Awaiting your approval' : 'Pending approvals'} action="View all" onAction={() => navigate('/app/od')}>
        {ods.loading && <Skeleton className="h-24" />}
        {ods.error && <Notice tone="error">{ods.error}</Notice>}
        {ods.data && <OdRows list={waiting.slice(0, 5)} staff empty="No requests are waiting for you." />}
      </ListSection>
    </Screen>
  )
}
