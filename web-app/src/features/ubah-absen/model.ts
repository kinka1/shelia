import { BUCKET, bucketOf } from '@/lib/riwayat'
import { toWib, type AdminRow, type CheckInStatus } from '@/lib/adminAttendance'

export type Chip = 'semua' | 'hadir' | 'terlambat' | 'review' | 'tidak_hadir' | 'cuti'
export type RowChip = Exclude<Chip, 'semua'>
export const CHIPS: [Chip, string][] = [
  ['semua', 'Semua'], ['hadir', 'Hadir'], ['terlambat', 'Terlambat'], ['tidak_hadir', 'Tidak hadir'], ['cuti', 'Cuti dan izin'], ['review', 'Direview HR'],
]
export type Tone = 'success' | 'warning' | 'review' | 'danger' | 'neutral'

/** One chip per row: an open HR review first, then absence, leave, late, present (counts add up to Semua). */
export function chipOf(r: AdminRow): RowChip {
  if (r.hrOpen) return 'review'
  const b = bucketOf(r.status)
  if (b === 'tidak_hadir') return 'tidak_hadir'
  if (b === 'cuti' || b === 'izin' || b === 'dinas') return 'cuti'
  return b === 'terlambat' ? 'terlambat' : 'hadir'
}
const TONE: Record<RowChip, Tone> = { hadir: 'success', terlambat: 'warning', review: 'review', tidak_hadir: 'danger', cuti: 'neutral' }
export function tagOf(r: AdminRow): { label: string; tone: Tone; chip: RowChip } {
  const chip = chipOf(r)
  return { chip, tone: TONE[chip], label: chip === 'review' ? 'Direview HR' : BUCKET[bucketOf(r.status)].label }
}

export const clock = (s: string | null) => (s ? s.slice(11, 16).replace(':', '.') : '')

/** On time or late from the recorded code; null when the code is not one the edit takes. */
export function isLate(code: string): boolean | null {
  const recorded = code.toLowerCase() // legacy rows say Completed, LATE, ...
  if (recorded === 'late' || recorded === 'completedlate') return true
  if (recorded === 'checked_in' || recorded === 'completed') return false
  return null
}
/** The record keeps its code family: completed/completedlate (V1 after check-out) or checked_in/late. */
export const sendStatus = (code: string, late: boolean): CheckInStatus =>
  ['completed', 'completedlate'].includes(code.toLowerCase()) ? (late ? 'completedlate' : 'completed') : late ? 'late' : 'checked_in'

const shift = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10)
/** The backend takes a check-in from the day before the work date to the end of the day after. */
export const dayChoices = (workDate: string) => [shift(workDate, -1), workDate, shift(workDate, 1)]
const DAY = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
export const dayLabel = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`)
  return `${DAY[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`
}

/** The server's three refusals, worded before saving. `at` is 'YYYY-MM-DD HH:MM' WIB. */
export function limitError(at: string, row: AdminRow, now: Date): string {
  if (at > (toWib(now.toISOString()) ?? '')) return 'Jam masuk belum boleh di masa depan.'
  if (row.checkOut && at >= row.checkOut) return `Jam masuk harus sebelum jam pulang ${clock(row.checkOut)}.`
  const [first, , last] = dayChoices(row.date)
  if (at.slice(0, 10) < first || at.slice(0, 10) > last) return 'Jam masuk paling jauh sehari dari tanggal kerja.'
  return ''
}

const when = (s: string, workDate: string) => (s.slice(0, 10) === workDate ? clock(s) : `${dayLabel(s.slice(0, 10))} ${clock(s)}`)
const lateText = (late: boolean | null, code: string) => (late === null ? code || 'kosong' : late ? 'Terlambat' : 'Tepat waktu')
export function changes(row: AdminRow, at: string, late: boolean | null) {
  const out: { field: string; from: string; to: string }[] = []
  if (at !== row.checkIn) out.push({ field: 'Jam masuk', from: row.checkIn ? when(row.checkIn, row.date) : 'Belum masuk', to: when(at, row.date) })
  const was = isLate(row.status)
  if (late !== null && late !== was) out.push({ field: 'Status', from: lateText(was, row.status), to: lateText(late, '') })
  return out
}
