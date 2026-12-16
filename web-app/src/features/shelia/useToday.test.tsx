import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { toast } from 'sonner'
import { useToday } from './useToday'
import { saveSession } from '@/lib/shelia'
import type { FaceCheck } from '@/lib/faceQueue'

const check = (p: Partial<FaceCheck> = {}): FaceCheck => ({ id: 'c1', status: 'pending', position: 2, eta_seconds: 30, attempts_remaining: 3,
  kind: 'check_in', clock_time: '2026-12-16 07:02:00', bypass_allowed: false, bypass_token: null, ...p })
const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200 })
/** V1 today says check_in; V2 today answers the queue from `queue()`. */
function stub(queue: () => { mine: FaceCheck | null; check: FaceCheck | null }) {
  const f = vi.fn(async (url: string, _init?: RequestInit) => String(url).endsWith('/v2/attendance/user/today') ? json({ data: [], face_queue: queue() })
    : String(url).endsWith('/shifts/available') ? json({ data: [] }) : json({ data: { next_action: 'check_in' } }))
  vi.stubGlobal('fetch', f)
  return f
}
const v2 = (f: ReturnType<typeof stub>) => f.mock.calls.filter(([u]) => String(u).endsWith('/v2/attendance/user/today'))

beforeEach(() => { saveSession('tok', {}); toast.dismiss() })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); localStorage.clear(); vi.restoreAllMocks() })

describe('useToday face queue', () => {
  it('finds the open check on load, so a closed page resumes the wait', async () => {
    stub(() => ({ mine: check(), check: check() }))
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }) // the 5 s poll only
    const h = renderHook(() => useToday())
    await vi.waitFor(() => expect(h.result.current.check?.id).toBe('c1'))
  })

  it('polls a pending check every 5 s; a match toasts the time and reloads', async () => {
    let verdict: FaceCheck = check()
    const f = stub(() => ({ mine: verdict.status === 'pending' ? verdict : null, check: verdict }))
    const ok = vi.spyOn(toast, 'success')
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }) // the 5 s poll only
    const h = renderHook(() => useToday())
    await vi.waitFor(() => expect(h.result.current.check?.status).toBe('pending'))
    const before = v2(f).length
    await act(async () => { vi.advanceTimersByTime(5_000) })
    await vi.waitFor(() => expect(v2(f).length).toBe(before + 1))
    expect(JSON.parse(String(v2(f).at(-1)![1]!.body))).toMatchObject({ face_check_id: 'c1' })
    verdict = check({ status: 'verified' })
    await act(async () => { vi.advanceTimersByTime(5_000) })
    await vi.waitFor(() => expect(h.result.current.check).toBeNull())
    expect(ok).toHaveBeenCalledWith('Absen masuk tercatat 07.02.')
  })

  it('a retake stops the polling and keeps the check for the card', async () => {
    let verdict: FaceCheck = check()
    const f = stub(() => ({ mine: verdict, check: verdict }))
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }) // the 5 s poll only
    const h = renderHook(() => useToday())
    await vi.waitFor(() => expect(h.result.current.check?.status).toBe('pending'))
    verdict = check({ status: 'retake_needed', attempts_remaining: 2 })
    await act(async () => { vi.advanceTimersByTime(5_000) })
    await vi.waitFor(() => expect(h.result.current.check?.status).toBe('retake_needed'))
    const n = v2(f).length
    await act(async () => { vi.advanceTimersByTime(15_000) })
    expect(v2(f).length).toBe(n)
  })

  it('an HR review verdict says so', async () => {
    let verdict: FaceCheck = check({ kind: 'check_out' })
    stub(() => ({ mine: verdict.status === 'pending' ? verdict : null, check: verdict }))
    const info = vi.spyOn(toast, 'info')
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }) // the 5 s poll only
    const h = renderHook(() => useToday())
    await vi.waitFor(() => expect(h.result.current.check?.status).toBe('pending'))
    verdict = check({ kind: 'check_out', status: 'hr_review' })
    await act(async () => { vi.advanceTimersByTime(5_000) })
    await vi.waitFor(() => expect(h.result.current.check).toBeNull())
    expect(info).toHaveBeenCalledWith('Absen pulang tercatat 07.02, menunggu konfirmasi HR.')
  })
})
