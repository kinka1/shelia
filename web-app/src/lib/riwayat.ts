import { holidayName } from './holidays'
// Riwayat: one month of Shelia attendance and MagangHub logs, day by day.
// Status groups are the admin panel's (admin-panel/src/pages/attendance/attendanceRecord.ts),
// so a day reads the same here as on the admin dashboard.
import { ApiError, errorText, sheliaApi } from './shelia'
import { fetchDailyLogs, type MhLog, type MhStatus } from './maganghub'

export type Bucket = 'hadir' | 'terlambat' | 'izin' | 'cuti' | 'dinas' | 'tidak_hadir' | 'belum' | 'libur' | 'kosong' | 'nanti'

export type SheliaRow = {
  attendance_date: string
  status?: string | null
  shift?: { name?: string } | null
  check_in?: { check_in_time?: string | null; status?: string | null } | null
  check_out?: { check_out_time?: string | null } | null
}

/** Label and tone (StatusPill/tint key) per bucket, like the admin panel dashboard. */
export const BUCKET: Record<Bucket, { label: string; tone: 'success' | 'warning' | 'info' | 'danger' | 'muted' | 'none' }> = {
  hadir: { label: 'Hadir', tone: 'success' },
  terlambat: { label: 'Terlambat', tone: 'warning' },
  izin: { label: 'Izin', tone: 'info' },
  cuti: { label: 'Cuti', tone: 'info' },
  dinas: { label: 'Dinas', tone: 'info' },
  tidak_hadir: { label: 'Tidak hadir', tone: 'danger' },
  belum: { label: 'Belum absen', tone: 'none' },
  libur: { label: 'Libur', tone: 'muted' },
  kosong: { label: 'Tidak ada catatan', tone: 'muted' },
  nanti: { label: 'Hari mendatang', tone: 'none' },
}

export const CUTI = new Set(['leave', 'annual_leave'])
export const IZIN = new Set(['day_off', 'permission', 'sick'])
const TERLAMBAT = new Set(['late', 'completedlate', 'done_late'])
const DINAS = new Set(['business_trip', 'completedtrip'])
const HADIR = new Set(['completed', 'checked_in', 'checked_out', 'pending_review', 'done', 'on_break', 'corrected', 'present'])

export function bucketOf(status?: string | null, checkInStatus?: string | null): Bucket {
  const s = (status ?? '').toLowerCase()
  if (TERLAMBAT.has(s) || (HADIR.has(s) && (checkInStatus ?? '').toLowerCase() === 'late')) return 'terlambat'
  if (HADIR.has(s)) return 'hadir'
  if (CUTI.has(s)) return 'cuti'
  if (IZIN.has(s)) return 'izin'
  if (DINAS.has(s)) return 'dinas'
  return 'tidak_hadir' // unknown or empty: the server's rule (Alpha)
}

// Order when a day has several sessions: the first one present in this list wins.
const RANK: Bucket[] = ['terlambat', 'hadir', 'dinas', 'cuti', 'izin', 'tidak_hadir']

/** The MagangHub half of a day: the log's review status, or Belum dikirim on a weekday without one. */
export type MhBucket = 'disetujui' | 'menunggu' | 'ditolak' | 'belum_kirim'
export const MH_BUCKET: Record<MhBucket, string> = {
  disetujui: 'Disetujui', menunggu: 'Menunggu review', ditolak: 'Ditolak', belum_kirim: 'Belum dikirim',
}
const mhBucketOf = (status?: string): MhBucket =>
  status === 'APPROVED' ? 'disetujui' : status === 'REJECTED' ? 'ditolak' : 'menunggu' // any other review state is still waiting

export type CalDay = { date: string; bucket: Bucket; mh: MhBucket | null; sessions: SheliaRow[]; log: MhLog | null }

const pad = (n: number) => String(n).padStart(2, '0')
/** No duty is expected: a weekend or public holiday, or a cuti/izin day. A MagangHub log is not "missing" there. */
const offDay = (date: string) => weekday(date) >= 5 || !!holidayName(date)
/** Shelia asks nothing on cuti and izin days; MagangHub still wants the log (sent as Hadir). */
const restDay = (date: string, bucket: Bucket) => offDay(date) || bucket === 'cuti' || bucket === 'izin'
/** 0 = Monday … 6 = Sunday, from the date parts (no time zone involved). */
export const weekday = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
}

export function monthDays(period: string, rows: SheliaRow[], logs: MhLog[], today: string): CalDay[] {
  const [y, m] = period.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Array.from({ length: last }, (_, i) => {
    const date = `${period}-${pad(i + 1)}`
    const sessions = rows.filter((r) => r.attendance_date?.slice(0, 10) === date)
    const log = logs.find((l) => l.date === date) ?? null
    let bucket: Bucket
    if (sessions.length) {
      const found = sessions.map((r) => bucketOf(r.status, r.check_in?.status))
      bucket = RANK.find((b) => found.includes(b))!
    } else if (weekday(date) >= 5 || holidayName(date)) bucket = 'libur' // weekends and public holidays without a row
    else if (date > today) bucket = 'nanti'
    else if (date === today) bucket = 'belum'
    else bucket = 'kosong'
    const mh = log ? mhBucketOf(log.status) : !offDay(date) && date <= today ? 'belum_kirim' : null
    return { date, bucket, mh, sessions, log }
  })
}

/** Work days are Monday–Friday up to today, without public holidays and cuti/izin days; log days keep cuti/izin.
 *  Hadir includes Terlambat and Dinas. */
export function monthCounts(days: CalDay[], today: string) {
  const has = (b: Bucket) => days.filter((d) => d.bucket === b).length
  return {
    hadir: has('hadir') + has('terlambat') + has('dinas'),
    workDays: days.filter((d) => d.date <= today && !restDay(d.date, d.bucket)).length,
    logDays: days.filter((d) => d.date <= today && !offDay(d.date)).length,
    terlambat: has('terlambat'),
    tidakHadir: has('tidak_hadir'),
    logs: days.filter((d) => d.log).length,
    disetujui: days.filter((d) => d.mh === 'disetujui').length,
    ditolak: days.filter((d) => d.mh === 'ditolak').length,
  }
}

export async function fetchSheliaMonth(period: string): Promise<SheliaRow[] | { error: string }> {
  try {
    const b = await sheliaApi<{ data?: unknown }>(`/v2/attendance/user/month?month=${period}`, { action: 'Riwayat Shelia sebulan' })
    return Array.isArray(b.data) ? (b.data as SheliaRow[]) : []
  } catch (e) {
    return { error: e instanceof ApiError ? errorText(e) : 'Gagal memuat riwayat Shelia.' }
  }
}

const MAX_PAGES = 10
/** MagangHub lists newest first; pages are read until they reach the month before. */
export async function fetchMhMonth(period: string, maxPages = MAX_PAGES): Promise<{ status: MhStatus; logs: MhLog[]; error?: string; capped?: string }> {
  const logs: MhLog[] = []
  let seen = 0
  let oldest = ''
  for (let page = 1; page <= maxPages; page++) {
    const r = await fetchDailyLogs(page, 'Riwayat MagangHub sebulan')
    if (r.status !== 'ok' || r.error) return { status: r.status, logs, ...(r.error ? { error: r.error } : {}) }
    logs.push(...r.rows.filter((l) => l.date?.startsWith(period)))
    seen += r.rows.length
    for (const l of r.rows) if (l.date && (!oldest || l.date < oldest)) oldest = l.date
    // Past the last page MagangHub repeats the last row instead of answering empty, so stop at its total.
    if ((r.total != null && seen >= r.total) || !r.rows.length || r.rows.some((l) => l.date && l.date < `${period}-01`)) return { status: 'ok', logs }
  }
  // ponytail: page cap, so an old month stops after maxPages requests; days before the oldest log read stay unknown.
  return { status: 'ok', logs, capped: oldest || `${period}-32` }
}

// ── One state per day (redesign): duties as marks, problems first ──────────────────────────────────────
export type Mark = 'done' | 'missing' | 'rejected' | 'unknown' | 'excused'
export type DayKind = 'lengkap' | 'belum' | 'tindakan' | 'off' | 'today' | 'later'
export type LbRow = { date: string; start: string; end: string; activities: string; review: string }
export type RDay = {
  date: string; kind: DayKind; marks: { masuk: Mark; log: Mark; logbook?: Mark; pulang: Mark }
  word?: string; late: boolean; sessions: SheliaRow[]; log: MhLog | null; lb: LbRow | null; missedOut: boolean; name: string
}
export type MonthInput = { period: string; today: string; shelia: SheliaRow[] | 'unknown'; logs: MhLog[] | 'unknown'; lb: LbRow[] | 'unknown' | 'none'
  /** Logs were read only back to this date (the page cap): older days have an unknown log. */
  logsFrom?: string }

const DAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
export const KIND_LABEL: Record<DayKind, string> = {
  lengkap: 'Lengkap', belum: 'Belum lengkap', tindakan: 'Perlu tindakan', off: 'Tidak dihitung', today: 'Hari ini', later: 'Nanti',
}
const PRESENT: Bucket[] = ['hadir', 'terlambat', 'dinas']
/** The internal Logbook started on this day; it is not due before it. */
export const LB_START = '2026-12-10'
const FINISHED = new Set(['checked_out', 'completed', 'done', 'completedlate', 'completedtrip', 'done_late'])

/** Days, counts and the "Perlu tindakan" list of one month. An unknown source (not connected or failed) is never
 *  "missing": its duty is left out of the day's decision, so a day is Belum lengkap only for a known missing duty. */
export function riwayatMonth(i: MonthInput) {
  const [y, m] = i.period.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const days: RDay[] = Array.from({ length: last }, (_, n) => {
    const date = `${i.period}-${pad(n + 1)}`
    const sessions = i.shelia === 'unknown' ? [] : i.shelia.filter((r) => r.attendance_date?.slice(0, 10) === date)
    const log = i.logs === 'unknown' ? null : i.logs.find((l) => l.date === date) ?? null
    const lb = Array.isArray(i.lb) ? i.lb.find((r) => r.date === date) ?? null : null
    const buckets = sessions.map((r) => bucketOf(r.status, r.check_in?.status))
    const leave = buckets.length > 0 && buckets.every((b) => b === 'cuti' || b === 'izin')
    const checkedIn = sessions.some((r) => r.check_in?.check_in_time) || buckets.some((b) => PRESENT.includes(b))
    // A finished status counts as checked out even without the time; a business trip has no check-out at all.
    const checkedOut = sessions.some((r) => r.check_out?.check_out_time || FINISHED.has(String(r.status ?? '').toLowerCase()))
    const trip = buckets.includes('dinas')
    const past = date < i.today
    const missedOut = past && checkedIn && !checkedOut && !leave && !trip
    const shelia = (done: boolean): Mark => (i.shelia === 'unknown' ? 'unknown' : leave ? 'excused' : done ? 'done' : 'missing')
    const marks: RDay['marks'] = {
      masuk: shelia(checkedIn),
      log: i.logs === 'unknown' || (i.logsFrom && date < i.logsFrom) ? 'unknown' : !log ? 'missing' : log.state === 'REJECTED' || log.status === 'REJECTED' ? 'rejected' : 'done',
      ...(i.lb !== 'none' && { logbook: date < LB_START ? 'excused' : i.lb === 'unknown' ? 'unknown' : lb ? 'done' : 'missing' }),
      pulang: shelia(checkedOut),
    }
    // Check-out is optional: its mark is shown, but it is never a duty.
    const due = Object.entries(marks).filter(([k, x]) => k !== 'pulang' && x !== 'unknown' && x !== 'excused').map(([, x]) => x)
    const holiday = holidayName(date)
    const off = weekday(date) >= 5 || !!holiday
    let kind: DayKind, word: string | undefined
    if (off) { kind = 'off'; word = holiday ? `Libur ${holiday}` : DAY_NAMES[weekday(date)] }
    else if (date > i.today) kind = 'later'
    else if (!due.length) kind = 'off' // nothing known about this day: not counted either way
    else if (marks.log === 'rejected') { kind = 'tindakan'; word = 'Log ditolak' }
    else if (due.every((x) => x === 'done')) kind = 'lengkap'
    else kind = date === i.today ? 'today' : 'belum'
    if (leave && !word) word = buckets.includes('cuti') ? 'Cuti' : 'Izin'
    const done = due.filter((x) => x === 'done').length
    const name = `${DAY_NAMES[weekday(date)]}, ${n + 1} ${MONTH_NAMES[m - 1]}. ${KIND_LABEL[kind]}.${off || kind === 'later' ? '' : ` ${done} dari ${due.length} tugas.`}`
    return { date, kind, marks, word, late: buckets.includes('terlambat'), sessions, log, lb, missedOut, name }
  })
  const counted = days.filter((d) => d.kind !== 'off' && d.kind !== 'later' && (d.date < i.today || d.kind === 'lengkap'))
  return {
    days,
    counts: {
      lengkap: counted.filter((d) => d.kind === 'lengkap').length,
      workDays: counted.length,
      tindakan: days.filter((d) => d.kind === 'tindakan').length,
      logs: i.logs === 'unknown' ? null : days.filter((d) => d.log).length,
      lb: Array.isArray(i.lb) ? days.filter((d) => d.lb).length : null,
      late: i.shelia === 'unknown' ? null : days.filter((d) => d.late).length,
    },
    actions: days.filter((d) => d.kind === 'tindakan').reverse(),
  }
}
