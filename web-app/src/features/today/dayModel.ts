// Hari ini in one pure function: which duties today has, which are done, and the one next step.
// The timeline, the panel, the rail badge, the tab title and ?do= all read this, so they never disagree.
import { fmtTime } from '@/lib/attendance'
import { holidayName } from '@/lib/holidays'
import { CUTI, IZIN } from '@/lib/riwayat'

export type DutyKey = 'masuk' | 'log' | 'logbook' | 'pulang'
export type DutyState = 'done' | 'open' | 'problem' | 'later' | 'rest'
export type Duty = { key: DutyKey; label: string; state: DutyState; detail: string; optional?: true }
export type Panel = 'login' | 'shelia' | 'log' | 'done' | 'rest'
export type DayInput = {
  date: string; now: number; holiday: boolean
  shelia: { loggedIn: boolean; today: any | null; failed?: boolean; check?: { kind: string; status: string } | null }
  mh: { connected: boolean; sentAt: string | null }
  lb: { connected: boolean; sent: boolean; error: boolean }
}
export type Day = {
  ready: boolean
  duties: Duty[]; open: number; total: number
  next: Panel; current: DutyKey | null
  rest: null | { kind: 'weekend' | 'holiday' | 'leave'; label: string }
  checkOutAt: number | null
  checkInAt: number | null
}

export const sheliaDone = (t: any): boolean => t?.status === 'checked_in' || t?.status === 'late'
const dot = (v: unknown, workDate?: string) => fmtTime(v, workDate).replace(':', '.')
/** Shelia sends plain columns as WIB text and cast datetimes as ISO with a zone. */
const wibMs = (v: unknown): number | null => {
  if (!v || typeof v !== 'string') return null
  const t = Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(v) ? v : `${v.replace(' ', 'T')}+07:00`)
  return Number.isNaN(t) ? null : t
}
const isOpen = (d: Duty) => d.state === 'open' || d.state === 'problem'

export function dayModel(i: DayInput): Day {
  const t = i.shelia.today
  const weekday = new Date(`${i.date}T00:00:00Z`).getUTCDay()
  const holiday = holidayName(i.date)
  const status = String(t?.status ?? '')
  const rest: Day['rest'] =
    weekday === 0 || weekday === 6 ? { kind: 'weekend', label: 'Akhir pekan' }
    : holiday ? { kind: 'holiday', label: `Libur nasional, ${holiday}` }
    : i.holiday ? { kind: 'holiday', label: 'Libur hari ini' }
    : CUTI.has(status) || IZIN.has(status) ? { kind: 'leave', label: CUTI.has(status) ? 'Cuti' : 'Izin' }
    : null
  const offDay = !!rest && rest.kind !== 'leave' // weekend or holiday: nothing is asked
  const leave = rest?.kind === 'leave'
  const sessions: any[] = Array.isArray(t?.sessions) ? t.sessions : []
  const last = sessions[sessions.length - 1]
  const masukDone = sheliaDone(t)
  const pulangDone = masukDone && t?.next_action !== 'check_out'
  const checkOutAt = wibMs(last?.shift?.check_out_start_at)
  const restDuty = (d: Duty): Duty => (offDay && d.state !== 'done' ? { ...d, state: 'rest', detail: 'Tidak perlu hari ini' } : d)
  const leaveText = `${rest?.label}, tercatat di Shelia`

  // Logged in but today not loaded: say so, never guess "Belum masuk" for someone who may be checked in.
  const unknown: Pick<Duty, 'state' | 'detail'> | null = i.shelia.loggedIn && !t
    ? (i.shelia.failed ? { state: 'problem', detail: 'Status belum dimuat' } : { state: 'later', detail: 'Memuat…' }) : null
  // A clock held for its face check is not recorded yet: waiting, or a retake to take.
  const held = (kind: string): Pick<Duty, 'state' | 'detail'> | null => i.shelia.check?.kind !== kind ? null
    : i.shelia.check.status === 'retake_needed' ? { state: 'open', detail: 'Perlu foto ulang' } : { state: 'later', detail: 'Menunggu verifikasi wajah' }
  const masuk: Duty = !i.shelia.loggedIn ? { key: 'masuk', label: 'Masuk', state: 'problem', detail: 'Perlu login' }
    : unknown ? { key: 'masuk', label: 'Masuk', ...unknown }
    : held('check_in') ? { key: 'masuk', label: 'Masuk', ...held('check_in')! }
    : masukDone ? { key: 'masuk', label: 'Masuk', state: 'done', detail: `Masuk ${dot(last?.check_in_time, last?.work_date)}` }
    : leave ? { key: 'masuk', label: 'Masuk', state: 'rest', detail: leaveText }
    : { key: 'masuk', label: 'Masuk', state: 'open', detail: 'Belum masuk' }
  const pulang: Duty = !i.shelia.loggedIn ? { key: 'pulang', label: 'Pulang', state: 'problem', detail: 'Perlu login' }
    : unknown ? { key: 'pulang', label: 'Pulang', ...unknown }
    : held('check_out') ? { key: 'pulang', label: 'Pulang', ...held('check_out')! }
    : pulangDone ? { key: 'pulang', label: 'Pulang', state: 'done', detail: `Pulang ${dot(last?.check_out_time, last?.work_date)}` }
    : leave ? { key: 'pulang', label: 'Pulang', state: 'rest', detail: leaveText }
    : !masukDone ? { key: 'pulang', label: 'Pulang', state: 'later', detail: 'Opsional' }
    : checkOutAt && i.now < checkOutAt ? { key: 'pulang', label: 'Pulang', state: 'later', detail: `Opsional · dibuka ${dot(last.shift.check_out_start_at)}` }
    : { key: 'pulang', label: 'Pulang', state: 'open', detail: 'Opsional' }
  const log: Duty = i.mh.sentAt ? { key: 'log', label: 'Log harian', state: 'done', detail: `Terkirim ${i.mh.sentAt}` }
    : !i.mh.connected ? { key: 'log', label: 'Log harian', state: 'problem', detail: 'Belum terhubung' }
    : { key: 'log', label: 'Log harian', state: 'open', detail: 'Belum diisi' }
  const logbook: Duty | null = !i.lb.connected ? null
    : i.lb.sent ? { key: 'logbook', label: 'Logbook', state: 'done', detail: 'Terisi' }
    : i.lb.error ? { key: 'logbook', label: 'Logbook', state: 'problem', detail: 'Status belum pasti' }
    : { key: 'logbook', label: 'Logbook', state: 'open', detail: 'Belum diisi' }
  // Check-out is optional: shown, but never counted and never the next step (it opens from its row).
  const duties = [masuk, log, ...(logbook ? [logbook] : []), { ...pulang, optional: true as const }].map(restDuty)
  const d = (k: DutyKey) => duties.find((x) => x.key === k)!

  let next: Panel, current: DutyKey | null
  if (offDay) [next, current] = ['rest', null]
  else if (!i.shelia.loggedIn) [next, current] = ['login', 'masuk']
  else if (unknown) [next, current] = ['shelia', 'masuk'] // the Shelia panel shows the loading or the error with Coba lagi
  else if (isOpen(d('masuk'))) [next, current] = ['shelia', 'masuk']
  else if (isOpen(d('log'))) [next, current] = ['log', 'log']
  else if (logbook && isOpen(d('logbook'))) [next, current] = ['log', 'logbook']
  else [next, current] = ['done', null]

  return {
    ready: !i.shelia.loggedIn || !!t,
    duties, open: duties.filter((x) => !x.optional && x.state !== 'done' && x.state !== 'rest').length, total: duties.filter((x) => !x.optional).length,
    next, current, rest, checkOutAt, checkInAt: wibMs(last?.check_in_time),
  }
}

/** The panel a timeline row opens. */
export const panelOf = (k: DutyKey, d: Day): Panel =>
  k === 'log' || k === 'logbook' ? 'log' : d.duties.find((x) => x.key === 'masuk')?.detail === 'Perlu login' ? 'login' : 'shelia'

const hm = (ms: number) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms).replace(/[:.]/, '.')
const LEAD = 15 * 60_000 // the Chrome alarms: masuk 15 min before it closes, pulang when it opens, 15 min before check-out closes

/** The next Chrome reminder for a duty still open today, from the shift times Phoenix already knows. */
export function nextReminder(t: { masukEnd?: number | null; pulangAt?: number | null; tutupAt?: number | null }, day: Day, now: number): { at: string; what: string } | null {
  if (day.rest && day.rest.kind !== 'leave') return null
  const st = (k: DutyKey) => day.duties.find((d) => d.key === k)?.state
  const due: [number | null | undefined, string, boolean][] = [
    [t.masukEnd && t.masukEnd - LEAD, 'absen masuk', st('masuk') === 'open' || st('masuk') === 'problem'],
    [t.pulangAt, 'absen pulang', st('pulang') === 'later' || st('pulang') === 'open'],
    [t.tutupAt && t.tutupAt - LEAD, 'absen pulang ditutup', st('pulang') === 'later' || st('pulang') === 'open'],
  ]
  const n = due.filter(([at, , open]) => open && at && at > now).sort((a, b) => a[0]! - b[0]!)[0]
  return n ? { at: hm(n[0]!), what: n[1] } : null
}

/** The rail footer line about reminders (report 07 §3.1). Null when neither Chrome nor Telegram reminds. */
export function reminderLine(o: { ext: boolean; telegram: boolean; day: Day; next: { at: string; what: string } | null }): { tone: 'aktif' | 'sebagian' | 'diam'; text: string } | null {
  if (!o.ext && !o.telegram) return null
  if (o.day.rest && o.day.rest.kind !== 'leave') return { tone: 'diam', text: `Pengingat diam · ${o.day.rest.label}.` }
  if (o.day.open === 0) return { tone: 'diam', text: 'Pengingat diam · Semua tugas hari ini selesai.' }
  if (!o.ext) return { tone: 'sebagian', text: 'Pengingat sebagian · Telegram saja. Pasang ekstensi.' }
  return { tone: 'aktif', text: `Pengingat aktif${o.next ? ` · Berikutnya ${o.next.at}, ${o.next.what}.` : ''}` }
}
