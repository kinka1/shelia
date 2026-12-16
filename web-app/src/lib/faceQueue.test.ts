import { afterEach, describe, expect, it, vi } from 'vitest'
import { readQueue, waitLines, type FaceCheck } from './faceQueue'

const check = (p: Partial<FaceCheck> = {}): FaceCheck => ({ id: 'c1', status: 'pending', position: null, eta_seconds: null, attempts_remaining: 3,
  kind: 'check_in', clock_time: null, bypass_allowed: false, bypass_token: null, ...p })
afterEach(() => vi.unstubAllGlobals())

describe('waitLines', () => {
  it('says the place, the time and the held clock when known', () => {
    expect(waitLines(check({ position: 3, eta_seconds: 70, clock_time: '2026-12-16 07:02:00' }))).toEqual(['Antrean ke-3', 'sekitar 2 menit', 'Jam tercatat 07.02'])
  })
  it('says less when the line is unknown', () => {
    expect(waitLines(check())).toEqual([])
    expect(waitLines(check({ eta_seconds: 20 }))).toEqual(['kurang dari 1 menit'])
  })
})

describe('readQueue', () => {
  it('asks V2 user/today for the named check and returns mine and check', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ data: [], face_queue: { mine: check(), check: check({ status: 'verified' }) } }), { status: 200 }))
    vi.stubGlobal('fetch', f)
    const q = await readQueue('c1')
    expect(String((f.mock.calls[0] as unknown as [string])[0])).toMatch(/\/api\/v2\/attendance\/user\/today$/)
    expect(JSON.parse(String((f.mock.calls[0] as unknown as [string, RequestInit])[1].body))).toMatchObject({ face_check_id: 'c1' })
    expect(q.mine?.id).toBe('c1')
    expect(q.check?.status).toBe('verified')
  })
  it('reads no queue as none', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 })))
    expect(await readQueue()).toEqual({ mine: null, check: null })
  })
})
