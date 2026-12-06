// OD screens from Figma: "Student · 3 New OD Request", "Student · 4 Request Status",
// "Mentor · 2 Review Request", "HOD · 2 Review Request", plus the Requests list (bottom nav tab).
// Proof is a Google Drive link (owner, 2026-12-06) instead of the Figma file upload.
import { ArrowRight, Check, ExternalLink, Link2, X } from 'lucide-react'
import { useId, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  api, cn, countMarks, errorText, fmtDate, fmtRange, fmtWhen, hhmm, todayIso, useLoad,
  type MyRecord, type OdRequest, type OdStatus, type Timetable,
} from './lib'
import { useSession } from './session'
import { Hero, Screen } from './shell'
import {
  Avatar, Button, Card, DetailRow, EmptyState, Field, Input, Notice, PersonCard, RequestCard,
  SectionCard, Segmented, Select, Skeleton, StatusPill, Textarea,
} from './ui'

const DRIVE_LINK = /^https:\/\/(drive|docs)\.google\.com\//
const periodsText = (r: OdRequest, last?: number) =>
  r.period_from === 1 && last !== undefined && r.period_to === last ? 'Full day (all periods)' : `Period ${r.period_from} to ${r.period_to}`

/* ---------------- Requests list ---------------- */

type Filter = 'waiting' | 'open' | 'closed' | 'all'

export function OdListPage() {
  const { user } = useSession()
  const navigate = useNavigate()
  const reviewer = user.role !== 'student'
  const waiting: OdStatus = user.role === 'mentor' ? 'submitted' : 'mentor_approved'
  const [filter, setFilter] = useState<Filter>(reviewer ? 'waiting' : 'all')
  const list = useLoad<OdRequest[]>('/od')
  const rows = (list.data ?? []).filter(r =>
    filter === 'waiting' ? r.status === waiting
      : filter === 'open' ? r.status === 'submitted' || r.status === 'mentor_approved'
      : filter === 'closed' ? !['submitted', 'mentor_approved'].includes(r.status)
      : true,
  )
  const options: { value: Filter; label: string }[] = reviewer
    ? [{ value: 'waiting', label: 'Waiting for me' }, { value: 'all', label: 'All' }]
    : [{ value: 'all', label: 'All' }, { value: 'open', label: 'In progress' }, { value: 'closed', label: 'Closed' }]

  return (
    <Screen hero={<Hero title={reviewer ? 'OD approvals' : 'My OD requests'} subtitle="Approval route: Student → Mentor → HOD" />}>
      <Segmented label="Filter requests" value={filter} options={options} onChange={setFilter} />
      {!reviewer && <Button size="lg" onClick={() => navigate('/app/od/new')}>New OD Request<ArrowRight /></Button>}
      {list.loading && <Skeleton className="h-32" />}
      {list.error && <Notice tone="error">{list.error}</Notice>}
      {list.data && rows.length === 0 && <EmptyState>{reviewer && filter === 'waiting' ? 'No requests are waiting for you.' : 'No OD requests here.'}</EmptyState>}
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map(r => (
          <RequestCard
            key={r.id}
            title={reviewer ? r.student_name : r.event_title}
            meta={reviewer ? `${r.event_title} · ${r.venue}` : `${r.event_type} · ${r.venue}`}
            status={r.status}
            dates={fmtRange(r.from_date, r.to_date)}
            actionLabel={reviewer && r.status === waiting ? 'Review' : 'View'}
            onClick={() => navigate(`/app/od/${r.id}`)}
          />
        ))}
      </div>
    </Screen>
  )
}

/* ---------------- New OD request ---------------- */

export function NewOdPage() {
  const { user, cls } = useSession()
  const navigate = useNavigate()
  const id = useId()
  const tt = useLoad<Timetable>(`/classes/${cls.id}/timetable`)
  const periods = tt.data?.periods ?? []
  const last = periods.at(-1)?.period_no ?? 1
  const start = todayIso() < cls.effective_from ? cls.effective_from : todayIso()
  const [f, setF] = useState({ event_title: '', event_type: '', venue: '', from_date: start, to_date: start, period_from: 1, period_to: 0, reason: '', proof_url: '' })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const periodTo = f.period_to || last

  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF(v => ({ ...v, [k]: k.startsWith('period') ? Number(e.target.value) : e.target.value }))

  async function submit(e?: FormEvent) {
    e?.preventDefault()
    if (!f.event_title.trim() || !f.event_type.trim() || !f.venue.trim() || !f.reason.trim()) return setError('Fill in every field.')
    if (f.to_date < f.from_date) return setError('The to date is before the from date.')
    if (periodTo < f.period_from) return setError('The last period is before the first period.')
    if (!DRIVE_LINK.test(f.proof_url.trim())) return setError('Paste a Google Drive link (https://drive.google.com/…).')
    setPending(true)
    setError('')
    try {
      const res = await api<OdRequest>('/od', { body: { ...f, period_to: periodTo } })
      navigate(`/app/od/${res.id}`, { replace: true })
    } catch (err) {
      setError(errorText(err, 'The request could not be submitted.'))
    } finally {
      setPending(false)
    }
  }

  const options = periods.map(p => <option key={p.period_no} value={p.period_no}>Period {p.period_no} · {hhmm(p.start_time)}–{hhmm(p.end_time)}</option>)

  return (
    <Screen
      hero={<Hero back="/app/od" title="New OD Request" subtitle="Submit your On-Duty request for approval" />}
      bar={<Button size="lg" className="flex-1" disabled={pending || periods.length === 0} onClick={() => submit()}>{pending ? 'Submitting…' : 'Submit request'}</Button>}
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate aria-busy={pending}>
        <SectionCard title="Your details">
          <dl>
            <DetailRow label="Name" value={user.full_name} />
            <DetailRow label="Email" value={user.email} />
            <DetailRow label="Class" value={`${cls.branch_section} · Sem ${cls.semester}`} />
          </dl>
        </SectionCard>

        <SectionCard title="Event details">
          <div className="grid gap-4">
            <Field label="Event / purpose" htmlFor={`${id}-t`}><Input id={`${id}-t`} value={f.event_title} onChange={set('event_title')} placeholder="e.g. Inter-college Hackathon" /></Field>
            <Field label="Event type" htmlFor={`${id}-ty`}><Input id={`${id}-ty`} value={f.event_type} onChange={set('event_type')} placeholder="e.g. Hackathon, Symposium, Workshop" /></Field>
            <Field label="Organisation / venue" htmlFor={`${id}-v`}><Input id={`${id}-v`} value={f.venue} onChange={set('venue')} placeholder="e.g. NIT Trichy" /></Field>
          </div>
        </SectionCard>

        <SectionCard title="Date & time">
          <div className="grid grid-cols-2 gap-3">
            <Field label="From date" htmlFor={`${id}-fd`}><Input id={`${id}-fd`} type="date" min={cls.effective_from} value={f.from_date} onChange={set('from_date')} /></Field>
            <Field label="To date" htmlFor={`${id}-td`}><Input id={`${id}-td`} type="date" min={f.from_date} value={f.to_date} onChange={set('to_date')} /></Field>
            <Field label="From period" htmlFor={`${id}-fp`}><Select id={`${id}-fp`} value={f.period_from} onChange={set('period_from')}>{options}</Select></Field>
            <Field label="To period" htmlFor={`${id}-tp`}><Select id={`${id}-tp`} value={periodTo} onChange={set('period_to')}>{options}</Select></Field>
          </div>
          <p className="mt-3 text-small font-medium text-muted-foreground">The same periods apply to every day in the range. Period 1 to {last} is the full day.</p>
        </SectionCard>

        <SectionCard title="Reason & proof">
          <div className="grid gap-4">
            <Field label="Reason for OD" htmlFor={`${id}-r`}><Textarea id={`${id}-r`} value={f.reason} onChange={set('reason')} placeholder="Why you need On-Duty" /></Field>
            <div className="rounded-card border-2 border-dashed border-primary/50 bg-primary-tint p-4">
              <label htmlFor={`${id}-p`} className="flex items-center gap-2 text-title font-bold text-primary-ink"><Link2 className="size-[18px]" />Google Drive link to invitation / proof</label>
              <Input id={`${id}-p`} type="url" inputMode="url" className="mt-3" value={f.proof_url} onChange={set('proof_url')} placeholder="https://drive.google.com/file/d/…" />
              <p className="mt-2 text-small font-medium text-label">Upload the file to Google Drive, set sharing to “Anyone with the link”, then paste the link here.</p>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Approval route">
          <div className="flex items-center justify-between px-2">
            {[{ n: user.full_name, r: 'student' as const, l: 'You', t: undefined }, { n: 'Mentor', r: 'mentor' as const, l: 'Mentor', t: 'M' }, { n: 'HOD', r: 'hod' as const, l: 'HOD', t: 'HOD' }].map((s, i) => (
              <div key={s.l} className="contents">
                {i > 0 && <ArrowRight className="size-5 text-label" aria-hidden />}
                <div className="flex flex-col items-center gap-1.5">
                  <Avatar name={s.n} role={s.r} size={44} text={s.t} />
                  <span className="text-small font-bold">{s.l}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-small font-medium text-muted-foreground">Your request goes to a mentor first, then to the HOD for final approval.</p>
        </SectionCard>
        {error && <Notice tone="error">{error}</Notice>}
      </form>
    </Screen>
  )
}

/* ---------------- Detail: student "Request status" / reviewer "Review request" ---------------- */

export function OdDetailPage() {
  const { user } = useSession()
  const id = Number(useParams().id)
  const [reload, setReload] = useState(0)
  const od = useLoad<OdRequest>(`/od/${id}?r=${reload}`)
  if (od.loading) return <Screen hero={<Hero back="/app/od" title="OD request" />}><Skeleton className="h-64" /></Screen>
  if (od.error || !od.data) return <Screen hero={<Hero back="/app/od" title="OD request" />}><Notice tone="error">{od.error ?? 'Not found.'}</Notice></Screen>
  return user.role === 'student'
    ? <RequestStatus od={od.data} onChanged={() => setReload(n => n + 1)} />
    : <ReviewRequest od={od.data} onChanged={() => setReload(n => n + 1)} />
}

/** Figma "Step 2 of 4": 1 submitted, 2 mentor, 3 HOD, 4 OD letter. */
function stepOf(od: OdRequest) {
  switch (od.status) {
    case 'submitted': return { step: 1, text: 'Awaiting mentor approval' }
    case 'mentor_approved': return { step: 2, text: 'Awaiting HOD approval' }
    case 'approved': return { step: 3, text: 'Approved by HOD' }
    case 'rejected': return { step: od.approvals.some(a => a.level === 'hod') ? 3 : 2, text: 'Rejected' }
    case 'cancelled': return { step: od.approvals.length + 1, text: 'Cancelled by you' }
  }
}

function useLastPeriod() {
  const { cls } = useSession()
  return useLoad<Timetable>(`/classes/${cls.id}/timetable`).data?.periods.at(-1)?.period_no
}

function RequestStatus({ od, onChanged }: { od: OdRequest; onChanged: () => void }) {
  const last = useLastPeriod()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const { step, text } = stepOf(od)
  const mentor = od.approvals.find(a => a.level === 'mentor')
  const hod = od.approvals.find(a => a.level === 'hod')
  const canCancel = od.status === 'submitted' || od.status === 'mentor_approved'

  async function cancel() {
    if (!window.confirm('Cancel this OD request?')) return
    setPending(true)
    setError('')
    try {
      await api(`/od/${od.id}/cancel`, { method: 'POST' })
      onChanged()
    } catch (e) {
      setError(errorText(e, 'The request could not be cancelled.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <Screen
      hero={
        <Hero back="/app/od" title="Request status" subtitle={od.request_code}>
          <p className="mt-5 text-small font-bold">Step {step} of 4 · {text}</p>
          <div className="mt-2 h-2 rounded-full bg-white/25" role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={step}>
            <div className="h-2 rounded-full bg-white" style={{ width: `${(step / 4) * 100}%` }} />
          </div>
        </Hero>
      }
    >
      <EventCard od={od} />
      <SectionCard title="Request details">
        <dl>
          <DetailRow label="Request ID" value={od.request_code} />
          <DetailRow label="Applied on" value={fmtDate(od.created_at)} />
          <DetailRow label="Periods" value={periodsText(od, last)} />
          <DetailRow label="Mentor" value={mentor?.approver_name ?? 'Not reviewed yet'} />
          <DetailRow label="HOD" value={hod?.approver_name ?? 'Not reviewed yet'} />
        </dl>
      </SectionCard>
      <Timeline od={od} />
      {error && <Notice tone="error">{error}</Notice>}
      {canCancel && <Button variant="outline" size="lg" disabled={pending} onClick={cancel}>{pending ? 'Cancelling…' : 'Cancel request'}</Button>}
    </Screen>
  )
}

function EventCard({ od }: { od: OdRequest }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-title font-bold">{od.event_title}</p>
        <StatusPill status={od.status} />
      </div>
      <p className="mt-3 text-small font-medium text-muted-foreground">{od.event_type} · {od.venue}</p>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
        <span className="text-body font-bold tabular-nums">{fmtRange(od.from_date, od.to_date)}</span>
        <ProofLink url={od.proof_url} />
      </div>
    </Card>
  )
}

function ProofLink({ url }: { url: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-body font-bold text-primary hover:underline">
      Proof<ExternalLink className="size-3.5" />
    </a>
  )
}

function Timeline({ od }: { od: OdRequest }) {
  const mentor = od.approvals.find(a => a.level === 'mentor')
  const hod = od.approvals.find(a => a.level === 'hod')
  type State = 'done' | 'rejected' | 'current' | 'todo'
  const step = (label: string, a: typeof mentor, current: boolean, waitText: string) =>
    a
      ? { label: `${a.decision === 'approved' ? 'Approved' : 'Rejected'} by ${label}`, detail: `${a.approver_name} · ${fmtWhen(a.decided_at)}`, remarks: a.remarks, state: (a.decision === 'approved' ? 'done' : 'rejected') as State }
      : { label: `${label} approval`, detail: current ? waitText : 'Not reached', remarks: null, state: (current ? 'current' : 'todo') as State }
  const steps = [
    { label: 'Submitted by student', detail: fmtWhen(od.created_at), remarks: null as string | null, state: 'done' as State },
    step('Mentor', mentor, od.status === 'submitted', 'Awaiting action'),
    step('HOD', hod, od.status === 'mentor_approved', 'Awaiting action'),
    { label: 'OD letter issued', detail: 'OD letters are not available in this version yet', remarks: null, state: 'todo' as State },
  ]
  return (
    <SectionCard title="Approval timeline">
      <ol>
        {steps.map((s, i) => (
          <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
            {i < steps.length - 1 && <span className={cn('absolute top-8 bottom-1 left-[15px] w-0.5', s.state === 'done' ? 'bg-success' : 'bg-border')} aria-hidden />}
            <span className={cn(
              'z-10 grid size-8 shrink-0 place-items-center rounded-full text-body font-extrabold',
              s.state === 'done' && 'bg-success text-white',
              s.state === 'rejected' && 'bg-danger-solid text-white',
              s.state === 'current' && 'border-2 border-warning bg-warning-soft text-warning',
              s.state === 'todo' && 'border-2 border-[#94a3b8] bg-card text-label',
            )}>
              {s.state === 'done' ? <Check className="size-4" strokeWidth={3} /> : s.state === 'rejected' ? <X className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <div className="min-w-0 pt-1">
              <p className={cn('text-title font-bold', s.state === 'todo' && 'text-label')}>{s.label}</p>
              <p className="mt-0.5 text-small font-medium text-muted-foreground">{s.detail}</p>
              {s.remarks && <p className="mt-2 rounded-input bg-primary-soft px-3 py-2 text-small font-semibold text-primary-ink">“{s.remarks}”</p>}
            </div>
          </li>
        ))}
      </ol>
    </SectionCard>
  )
}

function ReviewRequest({ od, onChanged }: { od: OdRequest; onChanged: () => void }) {
  const { user, cls } = useSession()
  const navigate = useNavigate()
  const last = useLastPeriod()
  const marks = useLoad<MyRecord[]>(`/students/${od.student_id}/attendance`)
  const all = useLoad<OdRequest[]>('/od')
  const [remarks, setRemarks] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canDecide = (user.role === 'mentor' && od.status === 'submitted') || (user.role === 'hod' && od.status === 'mentor_approved')
  const mentor = od.approvals.find(a => a.level === 'mentor')
  const m = countMarks(marks.data ?? [])
  const approvedOds = (all.data ?? []).filter(r => r.student_id === od.student_id && r.status === 'approved').length

  async function decide(decision: 'approve' | 'reject') {
    setPending(true)
    setError('')
    try {
      const res = await api<{ request: OdRequest; periods_marked_od: number; mail_sent: boolean }>(`/od/${od.id}/decision`, { body: { decision, remarks } })
      setNotice(
        res.request.status === 'approved'
          ? `Approved. ${res.periods_marked_od} period${res.periods_marked_od === 1 ? '' : 's'} marked OD in attendance. ${res.mail_sent ? 'Approval email sent to the student.' : 'The approval email could not be sent.'}`
          : decision === 'approve' ? 'Approved and sent to the HOD.' : 'Rejected.',
      )
      setRemarks('')
      onChanged()
    } catch (e) {
      setError(errorText(e, 'The decision could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <Screen
      hero={<Hero back="/app/od" title="Review request" subtitle={`${od.request_code} · ${canDecide ? (user.role === 'hod' ? 'Final approval' : 'Pending your approval') : 'Read only'}`} />}
      bar={canDecide ? (
        <>
          <Button variant="danger" size="lg" className="flex-1" disabled={pending} onClick={() => decide('reject')}>Reject</Button>
          <Button size="lg" className="flex-1" disabled={pending} onClick={() => decide('approve')}>{pending ? 'Saving…' : 'Approve'}</Button>
        </>
      ) : undefined}
    >
      {notice && <Notice tone="success">{notice}</Notice>}
      <PersonCard name={od.student_name} role="student" line={`${cls.branch_section} · Year ${cls.year_of_study}`} email={od.student_email} />
      <SectionCard title="Student record">
        <dl>
          <DetailRow label="Periods attended" value={marks.data ? `${m.attended} of ${m.total} marked` : '–'} />
          <DetailRow label="Absent periods" value={marks.data ? m.absent : '–'} />
          <DetailRow label="ODs approved" value={all.data ? approvedOds : '–'} />
        </dl>
      </SectionCard>
      {user.role === 'hod' && mentor && (
        <>
          <div className="flex items-center justify-between">
            <h2 className="text-heading font-bold">Mentor recommendation</h2>
            <span className={cn('rounded-full px-2.5 py-1 text-caption font-bold', mentor.decision === 'approved' ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
              {mentor.decision === 'approved' ? 'Approved' : 'Rejected'}
            </span>
          </div>
          <Card className="flex items-center gap-3 p-3.5">
            <Avatar name={mentor.approver_name} role="mentor" />
            <div className="min-w-0">
              <p className="text-title font-bold">{mentor.approver_name}</p>
              <p className="text-small font-medium text-muted-foreground">Mentor · {fmtWhen(mentor.decided_at)}</p>
              {mentor.remarks && <p className="mt-1 text-small font-semibold text-mentor">“{mentor.remarks}”</p>}
            </div>
          </Card>
        </>
      )}
      <SectionCard title="OD details" action={<StatusPill status={od.status} />}>
        <dl>
          <DetailRow label="Event" value={od.event_title} />
          <DetailRow label="Type" value={od.event_type} />
          <DetailRow label="Venue" value={od.venue} />
          <DetailRow label="Duration" value={fmtRange(od.from_date, od.to_date)} />
          <DetailRow label="Time" value={periodsText(od, last)} />
          <DetailRow label="Proof" value={<ProofLink url={od.proof_url} />} />
        </dl>
      </SectionCard>
      <SectionCard title="Reason"><p className="text-body font-medium whitespace-pre-wrap text-label">{od.reason}</p></SectionCard>
      {canDecide ? (
        <Field label={user.role === 'hod' ? 'HOD remarks (optional)' : 'Remarks (optional)'} htmlFor="od-remarks">
          <Textarea id="od-remarks" value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Enter your remarks here" />
        </Field>
      ) : (
        <Timeline od={od} />
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {!canDecide && <Button variant="secondary" size="lg" onClick={() => navigate('/app/od')}>Back to approvals</Button>}
    </Screen>
  )
}
