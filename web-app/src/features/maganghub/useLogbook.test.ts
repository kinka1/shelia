import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { LB_URL, lbDate } from '@/lib/logbook'
import { useLogbook } from './useLogbook'

const DAY = '2026-12-14'
const AUTH = { email: 'a@b.c', pin: '012345', user: { userId: 'u', nama: 'Ayu', mentorId: 'm' } }
function stub(rows: unknown[]) {
  const f = vi.fn(async (u: string) => new Response(JSON.stringify(u === LB_URL ? { status: 'success', data: { dailyActivities: rows } } : {})))
  vi.stubGlobal('fetch', f)
  return () => f.mock.calls.filter(([u]) => u === LB_URL).length
}

describe('useLogbook remembers today', () => {
  afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

  it('a sent answer is remembered for the day: the next mount asks the Logbook nothing', async () => {
    localStorage.setItem('logbook.auth', JSON.stringify(AUTH))
    const calls = stub([{ Date: lbDate(DAY) }])
    const first = renderHook(() => useLogbook(DAY))
    await waitFor(() => expect(first.result.current.status).toBe('sent'))
    first.unmount()
    const again = renderHook(() => useLogbook(DAY))
    expect(again.result.current.status).toBe('sent')
    await new Promise((r) => setTimeout(r, 20))
    expect(calls()).toBe(1)
  })

  it('an open answer shows at once on the next mount and is checked again quietly', async () => {
    localStorage.setItem('logbook.auth', JSON.stringify(AUTH))
    const calls = stub([])
    const first = renderHook(() => useLogbook(DAY))
    await waitFor(() => expect(first.result.current.status).toBe('open'))
    first.unmount()
    const again = renderHook(() => useLogbook(DAY))
    expect(again.result.current.status).toBe('open') // not 'checking'
    await waitFor(() => expect(calls()).toBe(2))
  })

  it('another day or another account is not taken from memory', async () => {
    localStorage.setItem('logbook.auth', JSON.stringify(AUTH))
    stub([{ Date: lbDate(DAY) }])
    const first = renderHook(() => useLogbook(DAY))
    await waitFor(() => expect(first.result.current.status).toBe('sent'))
    first.unmount()
    expect(renderHook(() => useLogbook('2026-12-15')).result.current.status).toBe('checking')
    localStorage.setItem('logbook.auth', JSON.stringify({ ...AUTH, email: 'x@y.z' }))
    expect(renderHook(() => useLogbook(DAY)).result.current.status).toBe('checking')
  })
})
