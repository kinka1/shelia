import { describe, expect, it } from 'vitest'
import { riwayatMonth, type LbRow, type MonthInput, type SheliaRow } from './riwayat'

const P = '2026-12', TODAY = '2026-12-14'
const inOut = (d: string, o: Partial<SheliaRow> = {}): SheliaRow => ({ attendance_date: `${d} 00:00:00`, status: 'checked_out',
  check_in: { check_in_time: `${d} 07:41:00`, status: 'checked_in' }, check_out: { check_out_time: `${d} 17:05:00` }, ...o })
const log = (d: string, status = 'APPROVED') => ({ date: d, status, activity_log: 'A', lesson_learned: 'B', obstacles: 'C', created_at: `${d}T13:05:00` })
const lb = (d: string): LbRow => ({ date: d, start: '08.00', end: '17.00', activities: 'A', review: 'Menunggu' })
const run = (o: Partial<MonthInput> = {}) => riwayatMonth({ period: P, today: TODAY, shelia: [], logs: [], lb: 'none', ...o })
const day = (r: ReturnType<typeof riwayatMonth>, d: number) => r.days[d - 1]

describe('riwayatMonth', () => {
  it('a weekday with every duty done is Lengkap with four done marks', () => {
    const r = run({ shelia: [inOut('2026-12-11')], logs: [log('2026-12-11')], lb: [lb('2026-12-11')] })
    expect(day(r, 11)).toMatchObject({ kind: 'lengkap', marks: { masuk: 'done', log: 'done', logbook: 'done', pulang: 'done' } })
    expect(day(r, 11).name).toBe('Jumat, 11 Desember. Lengkap. 3 dari 3 tugas.') // check-out is optional
  })
  it('a rejected log needs action and is listed', () => {
    const r = run({ shelia: [inOut('2026-12-10')], logs: [log('2026-12-10', 'REJECTED')] })
    expect(day(r, 10)).toMatchObject({ kind: 'tindakan', word: 'Log ditolak', marks: { log: 'rejected' } })
    expect(r.actions.map((d) => d.date)).toEqual(['2026-12-10'])
  })
  it('today with an open check-out is Hari ini, never an action', () => {
    const r = run({ shelia: [inOut(TODAY, { status: 'checked_in', check_out: null })] })
    expect(day(r, 14).kind).toBe('today')
    expect(r.actions).toEqual([])
  })
  it('a past weekday with the log missing is Belum lengkap', () => {
    expect(day(run({ shelia: [inOut('2026-12-08')] }), 8)).toMatchObject({ kind: 'belum', marks: { log: 'missing' } })
  })
  it('a weekend with nothing is Tidak dihitung with its day name', () => {
    expect(day(run(), 5)).toMatchObject({ kind: 'off', word: 'Sabtu' })
  })
  it('a holiday with a check-in stays Tidak dihitung, marks shown', () => {
    const d = day(run({ shelia: [inOut('2026-12-25')] }), 25)
    expect(d).toMatchObject({ kind: 'off', word: 'Libur Hari Raya Natal', marks: { masuk: 'done' } })
  })
  it('cuti: the Shelia duties are excused; with the log it is Lengkap, without it Belum lengkap', () => {
    const cuti = (d: string): SheliaRow => ({ attendance_date: `${d} 00:00:00`, status: 'annual_leave' })
    const r = run({ shelia: [cuti('2026-12-01'), cuti('2026-12-02')], logs: [log('2026-12-01')] })
    expect(day(r, 1)).toMatchObject({ kind: 'lengkap', word: 'Cuti', marks: { masuk: 'excused', pulang: 'excused', log: 'done' } })
    expect(day(r, 2).kind).toBe('belum')
  })
  it('an unknown source never makes a day Belum lengkap', () => {
    const r = run({ shelia: [inOut('2026-12-03')], logs: 'unknown' })
    expect(day(r, 3)).toMatchObject({ kind: 'lengkap', marks: { log: 'unknown' } })
    expect(r.counts.logs).toBeNull()
  })
  it('a day where no duty is known at all is not counted (never Lengkap from nothing)', () => {
    const r = run({ shelia: 'unknown', logs: 'unknown' })
    expect(day(r, 3).kind).toBe('off')
    expect(r.counts.workDays).toBe(0)
  })
  it('a rejection in the review state field counts too', () => {
    expect(day(run({ shelia: [inOut('2026-12-10')], logs: [{ ...log('2026-12-10'), status: 'PRESENT', state: 'REJECTED' }] }), 10).kind).toBe('tindakan')
  })

  it('a business trip or a finished status without a check-out time is not a missed check-out', () => {
    const r = run({ shelia: [{ attendance_date: '2026-12-08 00:00:00', status: 'business_trip' }, inOut('2026-12-09', { status: 'completed', check_out: null })], logs: [log('2026-12-08'), log('2026-12-09')] })
    expect(day(r, 8).missedOut).toBe(false)
    expect(day(r, 9)).toMatchObject({ missedOut: false, kind: 'lengkap' })
  })
  it('logs read only back to a date (the page cap): older days have an unknown log mark', () => {
    const r = run({ shelia: [inOut('2026-12-02'), inOut('2026-12-09')], logs: [log('2026-12-09')], logsFrom: '2026-12-07' })
    expect(day(r, 2).marks.log).toBe('unknown')
    expect(day(r, 9).marks.log).toBe('done')
  })

  it('without the Logbook there is no Logbook mark', () => {
    expect(day(run({ shelia: [inOut('2026-12-03')], logs: [log('2026-12-03')] }), 3).marks.logbook).toBeUndefined()
  })
  it('a late check-in is still Lengkap, marked late', () => {
    const d = day(run({ shelia: [inOut('2026-12-03', { status: 'late' })], logs: [log('2026-12-03')] }), 3)
    expect(d).toMatchObject({ kind: 'lengkap', late: true })
  })
  it('counts: work days so far, today only when complete; actions newest first', () => {
    const r = run({
      shelia: [inOut('2026-12-01'), inOut('2026-12-02', { status: 'checked_in', check_out: null }), inOut('2026-12-03'), inOut(TODAY)],
      logs: [log('2026-12-01'), log('2026-12-02'), log('2026-12-03', 'REJECTED'), log(TODAY)],
    })
    expect(r.counts.workDays).toBe(10) // 1-4, 7-11 (9 past weekdays) + today complete
    expect(r.counts.lengkap).toBe(3) // 1, 2 (no check-out is fine) and today
    expect(r.actions.map((d) => d.date)).toEqual(['2026-12-03'])
  })
})

describe('optional check-out and the Logbook start', () => {
  it('a day without a check-out is Lengkap and needs no action', () => {
    const r = run({ shelia: [inOut('2026-12-09', { status: 'checked_in', check_out: null })], logs: [log('2026-12-09')] })
    expect(day(r, 9).kind).toBe('lengkap')
    expect(r.actions).toEqual([])
  })
  it('the Logbook is not due before 10 December 2026', () => {
    const r = run({ shelia: [inOut('2026-12-09'), inOut('2026-12-10')], logs: [log('2026-12-09'), log('2026-12-10')], lb: [] })
    expect(day(r, 9)).toMatchObject({ kind: 'lengkap', marks: { logbook: 'excused' } })
    expect(day(r, 10)).toMatchObject({ kind: 'belum', marks: { logbook: 'missing' } })
  })
})
