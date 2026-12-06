import { useEffect, useState } from 'react'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Merge conditional class names and resolve Tailwind conflicts (same helper as TMM). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export type Role = 'student' | 'mentor' | 'hod'
export type User = { id: number; email: string; role: Role; full_name: string }
export type ClassInfo = {
  id: number; department: string; branch_section: string; year_of_study: number; semester: number
  batch: string; academic_year: string; hall: string | null; effective_from: string
}
export type Period = { period_no: number; start_time: string; end_time: string }
export type Slot = { day_of_week: number; period_no: number; subject: string }
export type Timetable = { class_id: number; periods: Period[]; slots: Slot[] }
export type Course = {
  category: 'course' | 'others'; course_code: string | null; course_name: string
  hours_per_week: number; staff_in_charge: string; supporting_staff: string | null
}
export type Student = { id: number; full_name: string; email: string }
export type Status = 'present' | 'absent' | 'od'
export type RecordView = { student_id: number; period_no: number; status: Status; marked_by: number; marked_at: string }

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const TOKEN_KEY = 'attendance.token'
export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

/** Where the API is. Locally the Vite proxy forwards /api/* to 127.0.0.1:3000. In a production
 *  build, set VITE_API_BASE (e.g. https://api.example.edu) or serve the API under /api. */
const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '/api'

/** Calls the Rust API. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'We couldn’t reach the service. Please try again.')
  }
  const text = await res.text()
  if (!res.ok) {
    let message = text || res.statusText
    try { message = JSON.parse(text).error ?? message } catch { /* plain text body */ }
    throw new ApiError(res.status, message)
  }
  return (text ? JSON.parse(text) : undefined) as T
}

export const errorText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback)

/** "09:05:00" -> "09:05" */
export const hhmm = (t: string) => t.slice(0, 5)

/** ISO weekday used by the API: 1 = Monday ... 7 = Sunday. */
export function isoDay(date: string) {
  const d = new Date(`${date}T00:00:00`).getDay()
  return d === 0 ? 7 : d
}

export const DAYS = [
  { day: 1, label: 'Mon' }, { day: 2, label: 'Tue' }, { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' }, { day: 5, label: 'Fri' }, { day: 6, label: 'Sat' },
]

export function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Requests started early (e.g. /classes while /me is still checking the login), reused by useLoad
 *  for 10 s so the page does not wait for one request after another. */
const early = new Map<string, { p: Promise<unknown>; at: number }>()
export function prefetch(path: string) {
  const hit = early.get(path)
  if (!hit || Date.now() - hit.at > 10_000) early.set(path, { p: api(path), at: Date.now() })
}
function startLoad<T>(path: string): Promise<T> {
  const hit = early.get(path)
  if (hit && Date.now() - hit.at <= 10_000) return hit.p as Promise<T>
  return api<T>(path)
}

/** Loads JSON from the API. Results are tagged with their path, so "loading" is derived, not set in the effect. */
export function useLoad<T>(path: string | null) {
  const [state, setState] = useState<{ path?: string; data?: T; error?: string }>({})
  useEffect(() => {
    if (!path) return
    let live = true
    startLoad<T>(path)
      .then(data => live && setState({ path, data }))
      .catch(e => live && setState({ path, error: errorText(e, 'Could not load.') }))
    return () => { live = false }
  }, [path])
  const current = state.path === path
  return { data: current ? state.data : undefined, error: current ? state.error : undefined, loading: !current }
}

export type OdStatus = 'submitted' | 'mentor_approved' | 'approved' | 'rejected' | 'cancelled'
export type OdApproval = { level: 'mentor' | 'hod'; approver_name: string; decision: 'approved' | 'rejected'; remarks: string | null; decided_at: string }
export type OdRequest = {
  id: number; request_code: string; student_id: number; student_name: string; student_email: string
  event_title: string; event_type: string; venue: string; from_date: string; to_date: string
  period_from: number; period_to: number; reason: string; proof_url: string; status: OdStatus
  created_at: string; approvals: OdApproval[]
}

export type MyRecord = { date: string; period_no: number; status: Status; subject: string | null }
export type Staff = { id: number; full_name: string; email: string; role: Role }

/** Period counts from attendance marks. No percentage: the rules are not decided yet (O-3). */
export function countMarks(records: { status: Status }[]) {
  const c = { present: 0, absent: 0, od: 0 }
  for (const r of records) c[r.status]++
  return { ...c, total: records.length, attended: c.present + c.od }
}

/** "Good morning" / "Good afternoon" / "Good evening", as in the Figma dashboards. */
export function greeting(now = new Date()) {
  const h = now.getHours()
  return h < 12 ? 'Good morning,' : h < 17 ? 'Good afternoon,' : 'Good evening,'
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "2026-11-24" -> "24 Nov 2026" (Figma date format). */
export function fmtDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** Figma range format: "24 Nov – 25 Nov 2026", or one date. */
export function fmtRange(from: string, to: string) {
  if (from === to) return fmtDate(from)
  const [a, b] = [fmtDate(from), fmtDate(to)]
  return from.slice(0, 4) === to.slice(0, 4) ? `${a.slice(0, -5)} – ${b}` : `${a} – ${b}`
}
/** Timestamp -> "22 Nov 2026 · 10:15 AM". */
export function fmtWhen(ts: string) {
  const d = new Date(ts)
  const t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()} · ${t}`
}

/** Up to two initials from letters only ("Dr. Meena Krishnan" -> "MK", "Ravi (temp)" -> "RT"). */
export function initials(name: string) {
  const words = name.replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '').split(/[^\p{L}]+/u).filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase() || '?'
}

export const roleLabel = (r: Role) => ({ student: 'Student', mentor: 'Mentor', hod: 'HOD' })[r]
