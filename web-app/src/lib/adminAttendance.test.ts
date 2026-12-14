import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { editCheckIn, listAttendance, toWib } from './adminAttendance'
import { ApiError, saveSession } from './shelia'

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const stub = (res: Response) => {
  const f = vi.fn().mockResolvedValue(res)
  vi.stubGlobal('fetch', f)
  return f
}
const sent = (f: ReturnType<typeof vi.fn>) => {
  const [url, init] = f.mock.calls[0] as [string, RequestInit]
  return { url, method: init.method, body: JSON.parse(init.body as string) }
}

beforeEach(() => saveSession('tok', {}))
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

describe('toWib', () => {
  it('converts UTC to WIB across midnight', () => {
    expect(toWib('2026-11-17T17:30:00.000000Z')).toBe('2026-11-18 00:30')
    expect(toWib('2026-11-18 00:00:00')).toBe('2026-11-18 00:00')
    expect(toWib(null)).toBeNull()
  })
})

describe('listAttendance', () => {
  it('posts the day and maps rows', async () => {
    const f = stub(reply({ data: { data: [{
      id: 'u1', attendance_date: '2026-11-18 00:00:00', status: 'late', employee: { full_name: 'Budi' },
      check_in_record: { check_in_time: '2026-11-18T01:40:00.000000Z' }, check_out_record: null,
    }] } }))
    const { rows, total } = await listAttendance('2026-11-18', '2026-11-18', 'budi')
    const s = sent(f)
    expect(s.url).toMatch(/\/api\/admin\/attendances$/)
    expect(s.method).toBe('POST')
    expect(s.body).toEqual({ start_date: '2026-11-18', end_date: '2026-11-18', per_page: 100, search: 'budi' })
    expect(rows).toEqual([{ id: 'u1', date: '2026-11-18', name: 'Budi', nik: '', hrOpen: false, checkIn: '2026-11-18 08:40', checkInSec: '00', checkOut: null, status: 'late' }])
    expect(total).toBe(1)
  })

  const row = (i: number) => ({ id: `u${i}`, attendance_date: '2026-11-18 00:00:00', status: 'late', employee: { full_name: `N${i}` }, check_in_record: null, check_out_record: null })
  const hundred = Array.from({ length: 100 }, (_, i) => row(i))
  it('reads every page, so records after the first 100 are not lost', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(reply({ data: { data: hundred, meta: { total: 101, last_page: 2 } } }))
      .mockResolvedValueOnce(reply({ data: { data: [row(100)], meta: { total: 101, last_page: 2 } } }))
    vi.stubGlobal('fetch', f)
    const r = await listAttendance('2026-11-18', '2026-11-18', '')
    expect(r.rows).toHaveLength(101)
    expect(r.total).toBe(101)
    expect(JSON.parse((f.mock.calls[1] as [string, RequestInit])[1].body as string).page).toBe(2)
  })

  it('stops when the API repeats a page (page ignored) and still reports the real total', async () => {
    const f = vi.fn(async () => reply({ data: { data: hundred, meta: { total: 150 } } }))
    vi.stubGlobal('fetch', f)
    const r = await listAttendance('2026-11-18', '2026-11-18', '')
    expect(r.rows).toHaveLength(100)
    expect(r.total).toBe(150)
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('omits a blank search', async () => {
    const f = stub(reply({ data: { data: [] } }))
    await listAttendance('2026-11-18', '2026-11-18', '  ')
    expect(sent(f).body).not.toHaveProperty('search')
  })
})

describe('listAttendance range and fields', () => {
  it('posts the range and maps the NIK and the open HR review', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ data: { data: [
      { id: 'a', attendance_date: '2026-12-14', status: 'late', employee: { full_name: 'A', nik: '123' }, needs_hr_review: 1, hr_review_status: 'pending' },
      { id: 'b', attendance_date: '2026-12-14', status: 'late', employee: { full_name: 'B' }, needs_hr_review: true, hr_review_status: 'approved' },
    ] } }), { status: 200 }))
    vi.stubGlobal('fetch', f)
    const r = await listAttendance('2026-12-08', '2026-12-14', '')
    expect(JSON.parse(String((f.mock.calls[0] as unknown as [string, RequestInit])[1].body))).toMatchObject({ start_date: '2026-12-08', end_date: '2026-12-14' })
    expect(r.rows.map((x) => [x.nik, x.hrOpen])).toEqual([['123', true], ['', false]])
  })
  it('keeps the seconds of the check-in, in either time format', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: { data: [
      { id: 'a', attendance_date: '2026-12-14', status: 'late', employee: {}, check_in_record: { check_in_time: '2026-12-14T01:40:42.000000Z' } },
      { id: 'b', attendance_date: '2026-12-14', status: 'late', employee: {}, check_in_record: { check_in_time: '2026-12-14 08:41:07' } },
    ] } }), { status: 200 })))
    const r = await listAttendance('2026-12-14', '2026-12-14', '')
    expect(r.rows.map((x) => [x.checkIn, x.checkInSec])).toEqual([['2026-12-14 08:40', '42'], ['2026-12-14 08:41', '07']])
  })
})

describe('editCheckIn', () => {
  it('sends WIB time and status', async () => {
    const f = stub(reply({ status: 'success', data: {} }))
    await editCheckIn('u1', '2026-11-18 07:55', 'checked_in')
    const s = sent(f)
    expect(s.url).toMatch(/\/api\/v2\/attendance\/admin\/u1\/check-in$/)
    expect(s.method).toBe('PATCH')
    expect(s.body).toEqual({ check_in_time: '2026-11-18 07:55', status: 'checked_in' })
  })

  it('throws the Shelia error', async () => {
    stub(reply({ status: 'error', message: 'Tidak boleh', error_code: 'ERR-HR-043' }, 403))
    const err = await editCheckIn('u1', '2026-11-18 07:55', 'checked_in').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('ERR-HR-043')
  })
})
