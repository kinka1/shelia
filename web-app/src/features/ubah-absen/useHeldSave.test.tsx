import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { toast } from 'sonner'
import { useHeldSave, type Job } from './useHeldSave'

const job = (id = 'u1'): Job => ({ id, name: 'Budi', at: '2026-12-14 07:55', status: 'checked_in' })
beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); toast.dismiss() })
afterEach(() => vi.useRealTimers())
const setup = (send = vi.fn(async () => {})) => {
  const onResult = vi.fn()
  const h = renderHook(() => useHeldSave(send, onResult))
  return { send, onResult, h }
}

describe('useHeldSave', () => {
  it('sends after 10 s, not before', async () => {
    const { send, onResult, h } = setup()
    act(() => h.result.current.hold(job()))
    expect(h.result.current.held.has('u1')).toBe(true)
    await act(async () => { vi.advanceTimersByTime(9_999) })
    expect(send).not.toHaveBeenCalled()
    await act(async () => { vi.advanceTimersByTime(1) })
    expect(send).toHaveBeenCalledWith(job())
    expect(onResult).toHaveBeenCalledWith(job(), null)
    expect(h.result.current.held.size).toBe(0)
  })
  it('Batalkan cancels: nothing is sent', async () => {
    const { send, h } = setup()
    act(() => h.result.current.hold(job()))
    await act(async () => { vi.advanceTimersByTime(5_000) })
    act(() => h.result.current.cancel('u1'))
    await act(async () => { vi.advanceTimersByTime(10_000) })
    expect(send).not.toHaveBeenCalled()
    expect(h.result.current.held.size).toBe(0)
  })
  it('two saves are independent', async () => {
    const { send, h } = setup()
    act(() => { h.result.current.hold(job('u1')); h.result.current.hold(job('u2')) })
    act(() => h.result.current.cancel('u1'))
    await act(async () => { vi.advanceTimersByTime(10_000) })
    expect(send.mock.calls).toEqual([[job('u2')]])
  })
  it('leaving the page sends at once', async () => {
    const { send, h } = setup()
    act(() => h.result.current.hold(job()))
    await act(async () => { vi.advanceTimersByTime(2_000) })
    h.unmount()
    expect(send).toHaveBeenCalledWith(job())
  })
  it('a refusal reaches onResult', async () => {
    const err = new Error('no')
    const { onResult, h } = setup(vi.fn(async () => { throw err }))
    act(() => h.result.current.hold(job()))
    await act(async () => { vi.advanceTimersByTime(10_000) })
    expect(onResult).toHaveBeenCalledWith(job(), err)
  })
  it('the Batalkan toast goes away when the save is sent, and a late Batalkan says it was sent', async () => {
    const dismiss = vi.spyOn(toast, 'dismiss')
    const info = vi.spyOn(toast, 'info')
    const { send, h } = setup()
    act(() => h.result.current.hold(job()))
    await act(async () => { vi.advanceTimersByTime(10_000) })
    expect(send).toHaveBeenCalledTimes(1)
    expect(dismiss).toHaveBeenCalledWith('held-u1')
    act(() => h.result.current.cancel('u1'))
    expect(info).toHaveBeenCalledWith('Sudah terkirim, tidak bisa dibatalkan.')
  })
  it('leaving the page removes the Batalkan toast too', () => {
    const dismiss = vi.spyOn(toast, 'dismiss')
    const { h } = setup()
    act(() => h.result.current.hold(job()))
    h.unmount()
    expect(dismiss).toHaveBeenCalledWith('held-u1')
  })
  it('stays held while the PATCH is on its way', async () => {
    let done!: () => void
    const { onResult, h } = setup(vi.fn(() => new Promise<void>((r) => { done = r })))
    act(() => h.result.current.hold(job()))
    await act(async () => { vi.advanceTimersByTime(10_000) })
    expect(h.result.current.held.has('u1')).toBe(true)
    await act(async () => { done() })
    expect(h.result.current.held.has('u1')).toBe(false)
    expect(onResult).toHaveBeenCalledWith(job(), null)
  })
  it('asks before closing the tab while a save is held', () => {
    const { h } = setup()
    const fire = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented }
    act(() => h.result.current.hold(job()))
    expect(fire()).toBe(true)
    act(() => h.result.current.cancel('u1'))
    expect(fire()).toBe(false)
  })
})
