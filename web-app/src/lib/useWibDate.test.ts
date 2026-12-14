import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useWibDate } from './useWibDate'

afterEach(() => vi.useRealTimers())

describe('useWibDate', () => {
  it('follows the Jakarta date: a tab left open past midnight sees the new day within a minute', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T16:59:30Z')) // 23.59.30 WIB
    const { result } = renderHook(() => useWibDate())
    expect(result.current).toBe('2026-12-14')
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(result.current).toBe('2026-12-15')
  })

  it('checks again when the tab comes back into view (timers sleep with the laptop)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T16:00:00Z'))
    const { result } = renderHook(() => useWibDate())
    vi.setSystemTime(new Date('2026-12-15T01:00:00Z')) // next morning, no timer fired
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(result.current).toBe('2026-12-15')
  })
})
