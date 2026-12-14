import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { causeOf, clearLog, groupActions, isStale, loggedFetch, useApiLog, type LogEntry } from './apiLog'

const json = (b: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(b), { status, headers })
const log = () => renderHook(() => useApiLog()).result.current
const mk = (o: Partial<LogEntry> & { action: string; id: number }): LogEntry => ({
  source: 'shelia', method: 'GET', path: '/x', title: 't', status: 200, ms: 1, at: o.id * 1000,
  reqHeaders: {}, reqBody: null, resHeaders: {}, resBody: null, ...o,
})

beforeEach(() => { clearLog(); vi.unstubAllGlobals() })
afterEach(() => vi.useRealTimers())

describe('pending calls', () => {
  it('a call shows as pending while it runs and the same entry is updated when it ends', async () => {
    let answer!: (r: Response) => void
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => { answer = r })))
    const p = loggedFetch('/api/x', { action: 'a' })
    await Promise.resolve()
    expect(log()).toHaveLength(1)
    expect(log()[0].status).toBe('pending')
    const id = log()[0].id
    answer(json({ ok: 1 }))
    await p
    expect(log()).toHaveLength(1)
    expect(log()[0]).toMatchObject({ id, status: 200 })
  })

  it('a call that ends after Bersihkan is dropped; undo brings the cleared calls back', async () => {
    let answer!: (r: Response) => void
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(json({})).mockImplementationOnce(() => new Promise<Response>((r) => { answer = r })))
    await loggedFetch('/api/a', { action: 'a' })
    const p = loggedFetch('/api/b', { action: 'b' })
    await Promise.resolve()
    let undo!: () => void
    act(() => { undo = clearLog() })
    answer(json({}))
    await p
    expect(log()).toEqual([])
    act(() => undo())
    expect(log().map((e) => e.action).sort()).toEqual(['a', 'b'])
    expect(log().find((e) => e.action === 'b')?.status).toBe(200) // it ended while cleared: undo brings the finished call
  })

  it('30 s without an answer is stale', () => {
    expect(isStale(mk({ action: 'a', id: 1, status: 'pending', at: 0 }), 31_000)).toBe(true)
    expect(isStale(mk({ action: 'a', id: 1, status: 'pending', at: 0 }), 10_000)).toBe(false)
  })
})

describe('groupActions', () => {
  it('one card per action: calls within 10 s join even when other actions run in between', () => {
    const g = groupActions([
      mk({ action: 'A', id: 5 }), mk({ action: 'B', id: 4 }), mk({ action: 'A', id: 3 }), mk({ action: 'B', id: 2 }),
      mk({ action: 'A', id: 40 - 30 - 9 }), // id 1: 2 s before A's id 3
    ].sort((x, y) => y.id - x.id))
    expect(g.map((x) => [x.action, x.entries.map((e) => e.id)])).toEqual([['A', [5, 3, 1]], ['B', [4, 2]]])
  })
  it('the same action a minute later is a new card; the card says if it failed or is running', () => {
    const g = groupActions([mk({ action: 'A', id: 70, status: 422 }), mk({ action: 'A', id: 2, status: 'pending' })])
    expect(g).toHaveLength(2)
    expect(g[0]).toMatchObject({ bad: true, pending: false })
    expect(g[1]).toMatchObject({ bad: false, pending: true })
  })
})

describe('causeOf', () => {
  const e = (o: Partial<LogEntry>) => mk({ action: 'a', id: 1, ...o })
  it('words the cause for the source', () => {
    expect(causeOf(e({ source: 'maganghub', status: 401 }))).toBe('Token MagangHub tidak berlaku')
    expect(causeOf(e({ source: 'shelia', status: 401 }))).toBe('Sesi Shelia berakhir')
    expect(causeOf(e({ source: 'logbook', status: 200, resBody: { status: 'error', message: 'PIN salah' } }))).toBe('Logbook menolak: PIN salah')
    expect(causeOf(e({ status: 429, resHeaders: { 'retry-after': '42' } }))).toBe('Terlalu banyak percobaan, tunggu 42 detik')
    expect(causeOf(e({ source: 'maganghub', status: 503 }))).toBe('Server MagangHub bermasalah')
    expect(causeOf(e({ status: null, method: 'POST' }))).toBe('Tidak terhubung; belum pasti terkirim')
    expect(causeOf(e({ status: null, method: 'GET' }))).toBe('Tidak terhubung')
    expect(causeOf(e({ status: 422, resBody: { message: 'Verifikasi wajah kedaluwarsa', error_code: 'ERR-HR-028' } }))).toBe('Verifikasi wajah kedaluwarsa · ERR-HR-028')
    expect(causeOf(e({ status: 404, resBody: { message: 'Tidak ada' } }))).toBe('Ditolak (404): Tidak ada')
    expect(causeOf(e({ status: 200 }))).toBe('')
    expect(causeOf(e({ status: 401, method: 'POST', path: '/api/auth/login' }))).toBe('NIK atau password salah')
    expect(causeOf(e({ status: 'pending', method: 'POST', at: 0 }), 31_000)).toBe('Tidak ada jawaban; belum pasti terkirim')
    expect(causeOf(e({ status: 'pending', method: 'GET', at: 0 }), 31_000)).toBe('Tidak ada jawaban')
    expect(causeOf(e({ status: 'pending', method: 'POST', at: 0 }), 5_000)).toBe('')
  })
})
