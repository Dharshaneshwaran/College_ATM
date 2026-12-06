// OD requests and approvals, following the Figma OD-Form-App screens:
// Student: New OD request + Request status. Mentor / HOD: queue + Review with Approve / Reject.
import { ArrowLeft, Check, ExternalLink, Plus, X } from 'lucide-react'
import { useId, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  api, cn, errorText, hhmm, todayIso, useLoad,
  type ClassInfo, type OdRequest, type OdStatus, type Timetable, type User,
} from '../lib'
import { Button, Card, Field, Input, Notice, PageHeader, Skeleton } from './ui'

const STATUS: Record<OdStatus, { label: string; cls: string }> = {
  submitted: { label: 'Waiting for mentor', cls: 'bg-warning-soft text-[#8a6a00]' },
  mentor_approved: { label: 'Waiting for HOD', cls: 'bg-warning-soft text-[#8a6a00]' },
  approved: { label: 'Approved', cls: 'bg-success-soft text-success' },
  rejected: { label: 'Rejected', cls: 'bg-destructive/10 text-destructive' },
  cancelled: { label: 'Cancelled', cls: 'bg-muted text-muted-foreground' },
}

const DRIVE_LINK = /^https:\/\/(drive|docs)\.google\.com\//

function StatusBadge({ status }: { status: OdStatus }) {
  return <span className={cn('inline-flex rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap', STATUS[status].cls)}>{STATUS[status].label}</span>
}

const dates = (r: OdRequest) => (r.from_date === r.to_date ? r.from_date : `${r.from_date} to ${r.to_date}`)
const when = (s: string) => new Date(s).toLocaleString()

export function OdPage({ user, cls }: { user: User; cls: ClassInfo }) {
  const [view, setView] = useState<'list' | 'new' | number>('list')
  const [reload, setReload] = useState(0)
  if (view === 'new') return <NewOdForm cls={cls} onBack={() => setView('list')} onCreated={id => { setReload(n => n + 1); setView(id) }} />
  if (typeof view === 'number') return <OdDetail id={view} user={user} reload={reload} onBack={() => setView('list')} onChanged={() => setReload(n => n + 1)} />
  return <OdList user={user} reload={reload} onOpen={setView} onNew={() => setView('new')} />
}

function OdList({ user, reload, onOpen, onNew }: { user: User; reload: number; onOpen: (id: number) => void; onNew: () => void }) {
  const reviewer = user.role !== 'student'
  const waiting = user.role === 'mentor' ? 'submitted' : 'mentor_approved'
  const [tab, setTab] = useState<'waiting' | 'all'>(reviewer ? 'waiting' : 'all')
  const list = useLoad<OdRequest[]>(`/od?${reviewer && tab === 'waiting' ? `status=${waiting}&` : ''}r=${reload}`)

  return (
    <div className="space-y-5">
      <PageHeader
        title={reviewer ? 'OD approvals' : 'My OD requests'}
        subtitle={reviewer ? 'Approval route: Student → Mentor → HOD' : 'Upload your proof to Google Drive and paste the share link in the request.'}
        actions={!reviewer && <Button onClick={onNew}><Plus />New OD request</Button>}
      />
      {reviewer && (
        <div className="inline-flex rounded-lg border border-border bg-card p-1" role="tablist">
          {(['waiting', 'all'] as const).map(t => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('cursor-pointer rounded-md px-3 py-1.5 text-sm', tab === t ? 'bg-primary text-white' : 'text-muted-foreground hover:bg-muted')}>
              {t === 'waiting' ? 'Waiting for me' : 'All requests'}
            </button>
          ))}
        </div>
      )}
      {list.loading && <Skeleton className="h-48" />}
      {list.error && <Notice tone="error">{list.error}</Notice>}
      {list.data && list.data.length === 0 && (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {reviewer ? (tab === 'waiting' ? 'No requests are waiting for you.' : 'No OD requests yet.') : 'You have not made any OD requests yet.'}
        </Card>
      )}
      {list.data && list.data.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Request</th>
                {reviewer && <th className="px-4 py-2.5 font-medium">Student</th>}
                <th className="px-4 py-2.5 font-medium">Event</th>
                <th className="px-4 py-2.5 font-medium">Dates</th>
                <th className="px-4 py-2.5 font-medium">Periods</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map(r => (
                <tr key={r.id} className="cursor-pointer border-b border-border last:border-0 hover:bg-[#fafafa]" onClick={() => onOpen(r.id)}>
                  <td className="px-4 py-2.5"><button type="button" className="cursor-pointer font-medium tabular-nums hover:underline" onClick={() => onOpen(r.id)}>{r.request_code}</button></td>
                  {reviewer && <td className="px-4 py-2.5"><span className="block font-medium">{r.student_name}</span><span className="block text-xs text-muted-foreground">{r.student_email}</span></td>}
                  <td className="px-4 py-2.5"><span className="block font-medium">{r.event_title}</span><span className="block text-xs text-muted-foreground">{r.event_type} · {r.venue}</span></td>
                  <td className="px-4 py-2.5 tabular-nums">{dates(r)}</td>
                  <td className="px-4 py-2.5 tabular-nums">P{r.period_from}–P{r.period_to}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}

const textareaCls = 'w-full min-w-0 rounded-md border border-[#d4d4d4] bg-card px-3 py-2 text-sm outline-none placeholder:text-muted-foreground hover:border-[#6f6f6f] focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20'
const selectCls = 'h-11 w-full rounded-md border border-[#d4d4d4] bg-card px-3 text-sm'

function NewOdForm({ cls, onBack, onCreated }: { cls: ClassInfo; onBack: () => void; onCreated: (id: number) => void }) {
  const id = useId()
  const tt = useLoad<Timetable>(`/classes/${cls.id}/timetable`)
  const periods = tt.data?.periods ?? []
  const start = todayIso() < cls.effective_from ? cls.effective_from : todayIso()
  const [f, setF] = useState({ event_title: '', event_type: '', venue: '', from_date: start, to_date: start, period_from: 1, period_to: 0, reason: '', proof_url: '' })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const last = periods.at(-1)?.period_no ?? 1
  const periodTo = f.period_to || last

  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF(v => ({ ...v, [k]: k.startsWith('period') ? Number(e.target.value) : e.target.value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!f.event_title.trim() || !f.event_type.trim() || !f.venue.trim() || !f.reason.trim()) return setError('Fill in every field.')
    if (f.to_date < f.from_date) return setError('The to date is before the from date.')
    if (periodTo < f.period_from) return setError('The last period is before the first period.')
    if (!DRIVE_LINK.test(f.proof_url.trim())) return setError('Paste a Google Drive link (https://drive.google.com/...). Set sharing to “Anyone with the link”.')
    setPending(true)
    setError('')
    try {
      const res = await api<OdRequest>('/od', { body: { ...f, period_to: periodTo } })
      onCreated(res.id)
    } catch (err) {
      setError(errorText(err, 'The request could not be submitted.'))
    } finally {
      setPending(false)
    }
  }

  const periodOptions = periods.map(p => <option key={p.period_no} value={p.period_no}>Period {p.period_no} ({hhmm(p.start_time)}–{hhmm(p.end_time)})</option>)

  return (
    <div className="space-y-5">
      <PageHeader title="New OD request" subtitle="Route: Student → Mentor → HOD" actions={<Button variant="outline" onClick={onBack}><ArrowLeft />Back</Button>} />
      <Card className="max-w-3xl p-5 sm:p-6">
        <form className="grid gap-5 sm:grid-cols-2" onSubmit={submit} noValidate aria-busy={pending}>
          <div className="sm:col-span-2"><Field label="Event title" htmlFor={`${id}-t`}><Input id={`${id}-t`} value={f.event_title} onChange={set('event_title')} placeholder="e.g. National Symposium on AI" /></Field></div>
          <Field label="Event type" htmlFor={`${id}-ty`}><Input id={`${id}-ty`} value={f.event_type} onChange={set('event_type')} placeholder="e.g. Paper presentation, Hackathon" /></Field>
          <Field label="Venue" htmlFor={`${id}-v`}><Input id={`${id}-v`} value={f.venue} onChange={set('venue')} placeholder="College / place" /></Field>
          <Field label="From date" htmlFor={`${id}-fd`}><Input id={`${id}-fd`} type="date" min={cls.effective_from} value={f.from_date} onChange={set('from_date')} /></Field>
          <Field label="To date" htmlFor={`${id}-td`}><Input id={`${id}-td`} type="date" min={f.from_date} value={f.to_date} onChange={set('to_date')} /></Field>
          <Field label="From period (each day)" htmlFor={`${id}-fp`}><select id={`${id}-fp`} className={selectCls} value={f.period_from} onChange={set('period_from')}>{periodOptions}</select></Field>
          <Field label="To period (each day)" htmlFor={`${id}-tp`}><select id={`${id}-tp`} className={selectCls} value={periodTo} onChange={set('period_to')}>{periodOptions}</select></Field>
          <div className="sm:col-span-2"><Field label="Reason" htmlFor={`${id}-r`}><textarea id={`${id}-r`} rows={3} className={textareaCls} value={f.reason} onChange={set('reason')} /></Field></div>
          <div className="sm:col-span-2">
            <Field label="Proof (Google Drive link)" htmlFor={`${id}-p`}>
              <Input id={`${id}-p`} type="url" value={f.proof_url} onChange={set('proof_url')} placeholder="https://drive.google.com/file/d/…" />
            </Field>
            <p className="mt-1.5 text-xs text-muted-foreground">Upload the invitation or certificate to Google Drive, set sharing to “Anyone with the link”, and paste the link here.</p>
          </div>
          {error && <div className="sm:col-span-2"><Notice tone="error">{error}</Notice></div>}
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" size="lg" disabled={pending || periods.length === 0}>{pending ? 'Submitting…' : 'Submit request'}</Button>
            <Button type="button" size="lg" variant="outline" onClick={onBack}>Cancel</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

function OdDetail({ id, user, reload, onBack, onChanged }: { id: number; user: User; reload: number; onBack: () => void; onChanged: () => void }) {
  const od = useLoad<OdRequest>(`/od/${id}?r=${reload}`)
  const [remarks, setRemarks] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const r = od.data
  const canDecide = !!r && ((user.role === 'mentor' && r.status === 'submitted') || (user.role === 'hod' && r.status === 'mentor_approved'))
  const canCancel = !!r && user.role === 'student' && (r.status === 'submitted' || r.status === 'mentor_approved')

  async function decide(decision: 'approve' | 'reject') {
    setPending(true)
    setError('')
    try {
      const res = await api<{ request: OdRequest; periods_marked_od: number; mail_sent: boolean }>(`/od/${id}/decision`, { body: { decision, remarks } })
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

  async function cancel() {
    if (!window.confirm('Cancel this OD request?')) return
    setPending(true)
    setError('')
    try {
      await api(`/od/${id}/cancel`, { method: 'POST' })
      setNotice('Request cancelled.')
      onChanged()
    } catch (e) {
      setError(errorText(e, 'The request could not be cancelled.'))
    } finally {
      setPending(false)
    }
  }

  const mentor = r?.approvals.find(a => a.level === 'mentor')
  const hod = r?.approvals.find(a => a.level === 'hod')
  const steps = r
    ? [
        { label: 'Submitted by student', state: 'done' as const, detail: when(r.created_at), remarks: null as string | null },
        mentor
          ? { label: 'Mentor review', state: mentor.decision === 'approved' ? ('done' as const) : ('rejected' as const), detail: `${mentor.decision === 'approved' ? 'Approved' : 'Rejected'} by ${mentor.approver_name} · ${when(mentor.decided_at)}`, remarks: mentor.remarks }
          : { label: 'Mentor review', state: r.status === 'submitted' ? ('current' as const) : ('todo' as const), detail: r.status === 'submitted' ? 'Waiting for a mentor' : 'Not reached', remarks: null },
        hod
          ? { label: 'HOD review', state: hod.decision === 'approved' ? ('done' as const) : ('rejected' as const), detail: `${hod.decision === 'approved' ? 'Approved' : 'Rejected'} by ${hod.approver_name} · ${when(hod.decided_at)}`, remarks: hod.remarks }
          : { label: 'HOD review', state: r.status === 'mentor_approved' ? ('current' as const) : ('todo' as const), detail: r.status === 'mentor_approved' ? 'Waiting for the HOD' : 'Not reached', remarks: null },
      ]
    : []

  return (
    <div className="space-y-5">
      <PageHeader
        title={r ? r.request_code : 'OD request'}
        subtitle={r ? `${r.student_name} · ${r.student_email}` : undefined}
        actions={<Button variant="outline" onClick={onBack}><ArrowLeft />Back</Button>}
      />
      {od.loading && <Skeleton className="h-72" />}
      {od.error && <Notice tone="error">{od.error}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      {r && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{r.event_title}</h2>
                <p className="text-sm text-muted-foreground">{r.event_type} · {r.venue}</p>
              </div>
              <StatusBadge status={r.status} />
            </div>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted-foreground">Dates</dt><dd className="mt-0.5 font-medium tabular-nums">{dates(r)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Periods (each day)</dt><dd className="mt-0.5 font-medium tabular-nums">Period {r.period_from} to {r.period_to}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Reason</dt><dd className="mt-0.5 whitespace-pre-wrap">{r.reason}</dd></div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted-foreground">Proof</dt>
                <dd className="mt-1">
                  <a href={r.proof_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted">
                    <ExternalLink className="size-3.5" />Open Google Drive proof
                  </a>
                </dd>
              </div>
            </dl>
            {canDecide && (
              <div className="mt-6 border-t border-border pt-5">
                <label htmlFor="od-remarks" className="text-sm font-medium">{user.role === 'hod' ? 'HOD remarks' : 'Mentor remarks'} (optional)</label>
                <textarea id="od-remarks" rows={3} className={cn(textareaCls, 'mt-2')} value={remarks} onChange={e => setRemarks(e.target.value)} />
                <div className="mt-3 flex gap-2">
                  <Button disabled={pending} onClick={() => decide('approve')} className="bg-emerald-600 hover:bg-emerald-700"><Check />Approve</Button>
                  <Button disabled={pending} variant="outline" onClick={() => decide('reject')} className="text-destructive"><X />Reject</Button>
                </div>
              </div>
            )}
            {canCancel && (
              <div className="mt-6 border-t border-border pt-5">
                <Button variant="outline" disabled={pending} onClick={cancel} className="text-destructive">Cancel request</Button>
              </div>
            )}
          </Card>
          <Card className="p-5">
            <h3 className="text-sm font-semibold">Timeline</h3>
            <ol className="mt-4 grid gap-4">
              {steps.map((s, i) => (
                <li key={s.label} className="flex gap-3">
                  <span className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold',
                    s.state === 'done' && 'bg-emerald-600 text-white',
                    s.state === 'rejected' && 'bg-destructive text-white',
                    s.state === 'current' && 'bg-primary text-white',
                    s.state === 'todo' && 'bg-muted text-muted-foreground',
                  )}>{s.state === 'done' ? '✓' : s.state === 'rejected' ? '✕' : i + 1}</span>
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">{s.label}</p>
                    <p className="text-xs text-muted-foreground">{s.detail}</p>
                    {s.remarks && <p className="mt-1 rounded-md bg-muted px-2 py-1 text-xs">“{s.remarks}”</p>}
                  </div>
                </li>
              ))}
            </ol>
            {r.status === 'cancelled' && <p className="mt-4 text-xs text-muted-foreground">The student cancelled this request.</p>}
            {r.status === 'approved' && <p className="mt-4 text-xs text-muted-foreground">These periods are marked OD (counted as present) in attendance.</p>}
          </Card>
        </div>
      )}
    </div>
  )
}
