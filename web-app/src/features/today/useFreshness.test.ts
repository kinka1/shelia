import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useFreshness } from './useFreshness'

let vis = 'visible'
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => vis })
const flip = (v: string) => { vis = v; document.dispatchEvent(new Event('visibilitychange')) }

describe('useFreshness', () => {
  afterEach(() => { vi.useRealTimers(); vis = 'visible' })

  it('reloads after 60 s hidden, not after 30 s', () => {
    vi.useFakeTimers()
    const reload = vi.fn()
    renderHook(() => useFreshness(reload))
    act(() => flip('hidden')); act(() => { vi.advanceTimersByTime(30_000) }); act(() => flip('visible'))
    expect(reload).not.toHaveBeenCalled()
    act(() => flip('hidden')); act(() => { vi.advanceTimersByTime(61_000) }); act(() => flip('visible'))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('offline, then online: reloads once and says so for 4 s', () => {
    vi.useFakeTimers()
    const reload = vi.fn()
    const { result } = renderHook(() => useFreshness(reload))
    act(() => { window.dispatchEvent(new Event('offline')) })
    expect(result.current).toEqual({ online: false, backOnline: false })
    act(() => { window.dispatchEvent(new Event('online')) })
    expect(result.current).toEqual({ online: true, backOnline: true })
    expect(reload).toHaveBeenCalledTimes(1)
    act(() => { vi.advanceTimersByTime(4_100) })
    expect(result.current.backOnline).toBe(false)
  })
})
