import { describe, expect, it } from 'vitest'
import { dayModel, nextReminder, panelOf, reminderLine, type DayInput, type DutyKey } from './dayModel'

const MON = '2026-12-14'
const at = (hm: string, date = MON) => Date.parse(`${date}T${hm}:00+07:00`)
const sess = (o: object = {}, date = MON) => [{ work_date: date, check_in_time: `${date} 07:41:00`, shift: { check_out_start_at: `${date} 17:00:00` }, ...o }]
const notIn = { status: 'not_checked_in', next_action: 'check_in', sessions: [] }
const inNow = { status: 'checked_in', next_action: 'check_out', sessions: sess() }
const allIn = { status: 'checked_in', next_action: null, sessions: sess({ check_out_time: `${MON} 17:05:00` }) }

const input = (o: Partial<DayInput> = {}): DayInput => ({
  date: MON, now: at('09:00'), holiday: false,
  shelia: { loggedIn: true, today: notIn },
  mh: { connected: true, sentAt: null },
  lb: { connected: false, sent: false, error: false },
  ...o,
})
const duty = (d: ReturnType<typeof dayModel>, k: DutyKey) => d.duties.find((x) => x.key === k)

describe('dayModel', () => {
  it('a weekday before check-in: two open duties (check-out is optional), the Shelia panel first', () => {
    const d = dayModel(input())
    expect(d.duties.map((x) => [x.key, x.state, x.detail])).toEqual([
      ['masuk', 'open', 'Belum masuk'], ['log', 'open', 'Belum diisi'], ['pulang', 'later', 'Opsional'],
    ])
    expect([d.total, d.open, d.next, d.current, d.ready]).toEqual([2, 2, 'shelia', 'masuk', true])
  })

  it('checked in: masuk done at 07.41, the log is next, pulang opens at 17.00', () => {
    const d = dayModel(input({ shelia: { loggedIn: true, today: inNow } }))
    expect(duty(d, 'masuk')).toMatchObject({ state: 'done', detail: 'Masuk 07.41' })
    expect(duty(d, 'pulang')).toMatchObject({ state: 'later', detail: 'Opsional · dibuka 17.00' })
    expect([d.next, d.current, d.checkOutAt]).toEqual(['log', 'log', at('17:00')])
  })

  it('log sent: the day is done, check-out not open yet does not hold it', () => {
    const d = dayModel(input({ shelia: { loggedIn: true, today: inNow }, mh: { connected: true, sentAt: '13.05' } }))
    expect(duty(d, 'log')).toMatchObject({ state: 'done', detail: 'Terkirim 13.05' })
    expect([d.next, d.current, d.open]).toEqual(['done', null, 0])
  })

  it('check-out open: pulang is open but optional, the day is done', () => {
    const d = dayModel(input({ now: at('17:10'), shelia: { loggedIn: true, today: inNow }, mh: { connected: true, sentAt: '13.05' } }))
    expect(duty(d, 'pulang')).toMatchObject({ state: 'open', detail: 'Opsional' })
    expect(d.next).toBe('done')
  })

  it('a check-in held for the face check reads as waiting, a retake as open', () => {
    const wait = dayModel(input({ shelia: { loggedIn: true, today: notIn, check: { kind: 'check_in', status: 'pending' } } }))
    expect(duty(wait, 'masuk')).toMatchObject({ state: 'later', detail: 'Menunggu verifikasi wajah' })
    const retake = dayModel(input({ shelia: { loggedIn: true, today: notIn, check: { kind: 'check_in', status: 'retake_needed' } } }))
    expect(duty(retake, 'masuk')).toMatchObject({ state: 'open', detail: 'Perlu foto ulang' })
    const out = dayModel(input({ now: at('17:30'), shelia: { loggedIn: true, today: inNow, check: { kind: 'check_out', status: 'pending' } } }))
    expect(duty(out, 'pulang')).toMatchObject({ state: 'later', detail: 'Menunggu verifikasi wajah' })
  })

  it('everything done: open 0 and the done panel', () => {
    const d = dayModel(input({ now: at('17:10'), shelia: { loggedIn: true, today: allIn }, mh: { connected: true, sentAt: '13.05' } }))
    expect(duty(d, 'pulang')).toMatchObject({ state: 'done', detail: 'Pulang 17.05' })
    expect([d.open, d.next, d.current]).toEqual([0, 'done', null])
  })

  it('a connected Logbook is a fourth duty and keeps the log panel open until it is sent', () => {
    const lb = { connected: true, sent: false, error: false }
    expect(dayModel(input({ lb })).total).toBe(3)
    const d = dayModel(input({ lb, shelia: { loggedIn: true, today: inNow }, mh: { connected: true, sentAt: '13.05' } }))
    expect(duty(d, 'logbook')).toMatchObject({ state: 'open', detail: 'Belum diisi' })
    expect([d.next, d.current]).toEqual(['log', 'logbook'])
  })

  it('a failed Logbook check is a problem', () => {
    const d = dayModel(input({ lb: { connected: true, sent: false, error: true } }))
    expect(duty(d, 'logbook')).toMatchObject({ state: 'problem', detail: 'Status belum pasti' })
  })

  it('MagangHub not connected is a problem that still counts as open', () => {
    const d = dayModel(input({ mh: { connected: false, sentAt: null } }))
    expect(duty(d, 'log')).toMatchObject({ state: 'problem', detail: 'Belum terhubung' })
    expect(d.open).toBe(2)
  })

  it('no Shelia login: masuk needs a login, the login panel is next, masuk and the log count (check-out is optional)', () => {
    const d = dayModel(input({ shelia: { loggedIn: false, today: null } }))
    expect(duty(d, 'masuk')).toMatchObject({ state: 'problem', detail: 'Perlu login' })
    expect([d.next, d.open, d.ready]).toEqual(['login', 2, true])
    expect(panelOf('pulang', d)).toBe('login')
  })

  it('logged in, today not loaded: Shelia rows say so instead of guessing', () => {
    const loading = dayModel(input({ shelia: { loggedIn: true, today: null } }))
    expect(loading.duties.filter((x) => x.key === 'masuk' || x.key === 'pulang').map((x) => [x.state, x.detail])).toEqual([['later', 'Memuat…'], ['later', 'Memuat…']])
    const failed = dayModel(input({ shelia: { loggedIn: true, today: null, failed: true } }))
    expect(failed.duties.find((x) => x.key === 'masuk')).toMatchObject({ state: 'problem', detail: 'Status belum dimuat' })
  })

  it('logged in but not loaded yet: not ready', () => {
    expect(dayModel(input({ shelia: { loggedIn: true, today: null } })).ready).toBe(false)
  })

  it('a Saturday is a rest day: nothing open, the rest panel', () => {
    const d = dayModel(input({ date: '2026-12-19', now: at('09:00', '2026-12-19') }))
    expect(d.rest).toEqual({ kind: 'weekend', label: 'Akhir pekan' })
    expect(d.duties.every((x) => x.state === 'rest' && x.detail === 'Tidak perlu hari ini')).toBe(true)
    expect([d.open, d.next]).toEqual([0, 'rest'])
  })

  it('a public holiday and the admin switch are rest days', () => {
    expect(dayModel(input({ date: '2026-12-25', now: at('09:00', '2026-12-25') })).rest).toMatchObject({ kind: 'holiday', label: expect.stringContaining('Natal') })
    expect(dayModel(input({ holiday: true })).rest).toEqual({ kind: 'holiday', label: 'Libur hari ini' })
  })

  it('a duty done on a rest day stays done', () => {
    const d = dayModel(input({ date: '2026-12-19', now: at('09:00', '2026-12-19'), shelia: { loggedIn: true, today: { ...inNow, sessions: sess({}, '2026-12-19') } } }))
    expect(duty(d, 'masuk')?.state).toBe('done')
  })

  it('cuti and izin: the Shelia duties rest, the log is still open and next', () => {
    const cuti = dayModel(input({ shelia: { loggedIn: true, today: { status: 'annual_leave', next_action: null, sessions: [] } }, lb: { connected: true, sent: false, error: false } }))
    expect(duty(cuti, 'masuk')).toMatchObject({ state: 'rest', detail: 'Cuti, tercatat di Shelia' })
    expect(duty(cuti, 'pulang')?.state).toBe('rest')
    expect(duty(cuti, 'log')?.state).toBe('open')
    expect([cuti.rest?.kind, cuti.next, cuti.open]).toEqual(['leave', 'log', 2])
    const izin = dayModel(input({ shelia: { loggedIn: true, today: { status: 'sick', next_action: null, sessions: [] } } }))
    expect(duty(izin, 'masuk')?.detail).toBe('Izin, tercatat di Shelia')
  })
})

describe('reminders', () => {
  const t = { masukEnd: at('08:00'), pulangAt: at('17:00'), tutupAt: at('18:00') }
  it('before check-in: masuk 15 minutes before it closes', () =>
    expect(nextReminder(t, dayModel(input({ now: at('07:00') })), at('07:00'))).toEqual({ at: '07.45', what: 'absen masuk' }))
  it('checked in: pulang when it opens, then 15 minutes before it closes', () => {
    const d = dayModel(input({ shelia: { loggedIn: true, today: inNow } }))
    expect(nextReminder(t, d, at('09:00'))).toEqual({ at: '17.00', what: 'absen pulang' })
    expect(nextReminder(t, d, at('17:10'))).toEqual({ at: '17.45', what: 'absen pulang ditutup' })
  })
  it('nothing left, or a rest day: no reminder', () => {
    expect(nextReminder(t, dayModel(input({ now: at('17:10'), shelia: { loggedIn: true, today: allIn }, mh: { connected: true, sentAt: '13.05' } })), at('17:10'))).toBeNull()
    expect(nextReminder(t, dayModel(input({ date: '2026-12-19' })), at('07:00'))).toBeNull()
  })
  it('the rail line', () => {
    const d = dayModel(input({ shelia: { loggedIn: true, today: inNow } }))
    expect(reminderLine({ ext: true, telegram: true, day: d, next: { at: '17.00', what: 'absen pulang' } })).toEqual({ tone: 'aktif', text: 'Pengingat aktif · Berikutnya 17.00, absen pulang.' })
    expect(reminderLine({ ext: false, telegram: true, day: d, next: null })).toEqual({ tone: 'sebagian', text: 'Pengingat sebagian · Telegram saja. Pasang ekstensi.' })
    expect(reminderLine({ ext: false, telegram: false, day: d, next: null })).toBeNull()
    const done = dayModel(input({ now: at('17:10'), shelia: { loggedIn: true, today: allIn }, mh: { connected: true, sentAt: '13.05' } }))
    expect(reminderLine({ ext: true, telegram: true, day: done, next: null })).toEqual({ tone: 'diam', text: 'Pengingat diam · Semua tugas hari ini selesai.' })
    const natal = dayModel(input({ date: '2026-12-25' }))
    expect(reminderLine({ ext: true, telegram: false, day: natal, next: null })).toEqual({ tone: 'diam', text: 'Pengingat diam · Libur nasional, Hari Raya Natal.' })
  })
})

describe('check-out is optional', () => {
  it('Pulang is shown as Opsional and left out of the count; the log done means the day is done', () => {
    const d = dayModel(input({ shelia: { loggedIn: true, today: inNow }, mh: { connected: true, sentAt: '13.05' } }))
    expect(d.duties.find((x) => x.key === 'pulang')).toMatchObject({ optional: true, detail: 'Opsional · dibuka 17.00' })
    expect([d.open, d.total, d.next, d.current]).toEqual([0, 2, 'done', null])
  })
  it('before check-in the count is Masuk and the log only', () => {
    expect(dayModel(input()).open).toBe(2)
  })
})
