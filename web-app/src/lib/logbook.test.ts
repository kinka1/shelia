import { afterEach, describe, expect, it, vi } from 'vitest'
import { LB_URL, lbDate, lbEvidence, lbLogin, lbMonth, lbRow, lbSend, lbToday, logDone } from './logbook'

const AUTH = { email: 'a@b.c', pin: '012345', user: { userId: 'MH1', nama: 'Ayu', mentorId: 'MNT1' } }
const row = (Date: string, o = {}) => ({ No: '1', Date, Activities: 'x', ...o })
const json = (b: unknown) => new Response(JSON.stringify(b))
/** fetch answers by the request's action; returns the parsed request bodies. */
function stub(answer: (req: { action: string; data?: any }) => unknown) {
  const f = vi.fn(async (_u: string, i: RequestInit) => {
    const a = answer(JSON.parse(String(i.body)))
    return a instanceof Response ? a : json(a)
  })
  vi.stubGlobal('fetch', f)
  return { f, reqs: () => f.mock.calls.map(([, i]) => JSON.parse(String(i.body))) }
}
const data = (rows: unknown[]) => ({ status: 'success', data: { dailyActivities: rows } })

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); localStorage.clear() })

describe('logbook client', () => {
  it('lbDate', () => {
    expect(lbDate('2026-12-14')).toBe('Senin, 14 Desember 2026')
    expect(lbDate('2026-12-06')).toBe('Minggu, 6 Desember 2026')
    expect(lbDate('2027-01-01')).toBe('Jumat, 1 Januari 2027')
  })

  it('lbRow trims', () => expect(lbRow(AUTH, '2026-12-14', '  A \n', 'https://gitlab.com/o/r')).toEqual({
    date: 'Senin, 14 Desember 2026', start: '08:00', end: '17:00', duration: 540, activities: 'A', activitiesStatus: 'Done',
    targetDesc: '', targetStatus: 'Achieved', note: '', evidence: 'https://gitlab.com/o/r', userId: 'MH1', namaPeserta: 'Ayu',
    mentorId: 'MNT1', tanggal: '2026-12-14', deskripsi: 'A', kategori: 'Mengerjakan Tugas', outputLink: 'https://gitlab.com/o/r', kendala: '' }))

  it('keeps the pin as typed / login trims the email', async () => {
    const s = stub(() => ({ status: 'success', user: { userId: 'MH1', nama: 'Ayu', mentorId: 'MNT1', role: 'Peserta' } }))
    expect(await lbLogin('  a@b.c ', '012345')).toEqual(AUTH)
    const [url, init] = s.f.mock.calls[0]
    expect(url).toBe(LB_URL)
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'Content-Type': 'text/plain;charset=utf-8' })
    expect(init.body).toBe('{"action":"login","email":"a@b.c","pin":"012345"}')
  })

  it('login without mentorId', async () => {
    stub(() => ({ status: 'success', user: { userId: 'MH1' } }))
    expect(await lbLogin('a@b.c', '1')).toEqual({ email: 'a@b.c', pin: '1', user: { userId: 'MH1', nama: '', mentorId: '' } })
  })

  it('login error → the site message', async () => {
    stub(() => ({ status: 'error', message: 'PIN salah' }))
    expect(await lbLogin('a@b.c', '1')).toEqual({ error: 'PIN salah' })
  })

  it('lbToday finds the row by Date or Tanggal', async () => {
    stub(() => data([row('Jumat, 11 Desember 2026'), row('', { Tanggal: '2026-12-10' })]))
    expect(await lbToday(AUTH, '2026-12-11')).toEqual({ sent: true })
    expect(await lbToday(AUTH, '2026-12-10')).toEqual({ sent: true })
    expect(await lbToday(AUTH, '2026-12-14')).toEqual({ sent: false })
  })

  it('matches loose date text', async () => {
    stub(() => data([row('Jumat,  04 Desember 2026 ')]))
    expect(await lbToday(AUTH, '2026-12-04')).toEqual({ sent: true })
    expect(await lbToday(AUTH, '2026-11-04')).toEqual({ sent: false })
  })

  it('lbToday errors: status error, non-JSON, offline, timeout', async () => {
    stub(() => ({ status: 'error', message: 'PIN salah' }))
    expect(await lbToday(AUTH, '2026-12-14')).toEqual({ error: 'PIN salah' })
    stub(() => new Response('<html>'))
    expect(await lbToday(AUTH, '2026-12-14')).toEqual({ error: expect.any(String) })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    expect(await lbToday(AUTH, '2026-12-14')).toEqual({ error: expect.any(String) })
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    const r = lbToday(AUTH, '2026-12-14')
    await vi.advanceTimersByTimeAsync(20_000)
    expect(await r).toEqual({ error: 'Logbook terlalu lama menjawab.' })
  })

  it('lbSend saves once, never on top of an existing row', async () => {
    let s = stub(() => data([row('Senin, 14 Desember 2026')]))
    expect(await lbSend(AUTH, '2026-12-14', 'A', 'E')).toEqual({ ok: true })
    expect(s.reqs().map((r) => r.action)).toEqual(['getData'])

    s = stub((r) => (r.action === 'getData' ? data([]) : { status: 'success' }))
    expect(await lbSend(AUTH, '2026-12-14', 'A', 'E')).toEqual({ ok: true })
    expect(s.reqs().map((r) => r.action)).toEqual(['getData', 'saveDailyActivity'])
    expect(s.reqs()[1]).toEqual({ action: 'saveDailyActivity', email: 'a@b.c', pin: '012345', data: lbRow(AUTH, '2026-12-14', 'A', 'E') })

    stub((r) => (r.action === 'getData' ? data([]) : { status: 'error', message: 'Gagal' }))
    expect(await lbSend(AUTH, '2026-12-14', 'A', 'E')).toEqual({ error: 'Gagal' })
  })

  it('lbSend does not save when today cannot be checked', async () => {
    const s = stub((r) => (r.action === 'getData' ? { status: 'error', message: 'PIN salah' } : { status: 'success' }))
    expect(await lbSend(AUTH, '2026-12-14', 'A', 'E')).toEqual({ error: 'PIN salah' })
    expect(s.reqs().map((r) => r.action)).toEqual(['getData'])
  })

  it('lbEvidence reads the repo list even without a DeepSeek key', () => {
    localStorage.setItem('generate.settings', JSON.stringify({ repos: [{ url: 'https://gitlab.com/o/r', token: 'T' }] }))
    expect(lbEvidence()).toBe('https://gitlab.com/o/r')
    localStorage.setItem('generate.settings', JSON.stringify({ repo: 'https://github.com/o/r' }))
    expect(lbEvidence()).toBe('https://github.com/o/r')
    localStorage.clear(); expect(lbEvidence()).toBe('')
  })

  it('lbEvidence sends a clean https link, never a token or an ssh path', () => {
    localStorage.setItem('generate.settings', JSON.stringify({ repos: [{ url: 'https://oauth2:glpat-secret@gitlab.com/o/r.git', token: 'T' }] }))
    expect(lbEvidence()).toBe('https://gitlab.com/o/r')
    localStorage.setItem('generate.settings', JSON.stringify({ repos: [{ url: 'git@gitlab.com:o/r.git', token: 'T' }] }))
    expect(lbEvidence()).toBe('https://gitlab.com/o/r')
    localStorage.setItem('generate.settings', JSON.stringify({ repos: [{ url: 'not a url', token: 'T' }] }))
    expect(lbEvidence()).toBe('')
  })

  it('logDone', () => {
    expect(logDone({ mhSent: false, lbConnected: false, lbSent: false })).toBe(false)
    expect(logDone({ mhSent: true, lbConnected: false, lbSent: false })).toBe(true)
    expect(logDone({ mhSent: true, lbConnected: true, lbSent: false })).toBe(false)
    expect(logDone({ mhSent: true, lbConnected: true, lbSent: true })).toBe(true)
    expect(logDone({ mhSent: false, lbConnected: true, lbSent: true })).toBe(false)
  })
})

describe('lbMonth', () => {
  const AUTH2 = { email: 'a@b.c', pin: '012345', user: { userId: 'u', nama: 'Ayu', mentorId: 'm' } }
  it('reads one month of rows with the real field names', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ status: 'success', data: { dailyActivities: [
      { Date: 'Kamis, 10 Desember 2026', Start: '08:00', End: '17:00', Activities: 'Merombak beranda', 'Status Review': 'Menunggu' },
      { Date: 'Senin, 30 November 2026', Start: '08:00', End: '17:00', Activities: 'x', 'Status Review': 'Menunggu' },
    ] } }))))
    expect(await lbMonth(AUTH2, '2026-12')).toEqual({ rows: [{ date: '2026-12-10', start: '08.00', end: '17.00', activities: 'Merombak beranda', review: 'Menunggu' }] })
    vi.unstubAllGlobals()
  })
  it('passes an error through', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ status: 'error', message: 'PIN salah' }))))
    expect(await lbMonth(AUTH2, '2026-12')).toMatchObject({ error: expect.stringContaining('PIN salah') })
    vi.unstubAllGlobals()
  })
})
