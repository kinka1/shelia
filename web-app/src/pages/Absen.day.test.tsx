import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useEffect, useState } from 'react'

// The cards are stubbed: this test is only about what the page does when the day changes.
// Each stub keeps per-mount state, like the real hooks: a new mount starts from the "current" values below.
const day = { today: { status: 'checked_in', next_action: 'done', sessions: [] } as any, sentAt: '16:42' as string | null }
vi.mock('@/features/session/SessionProvider', () => ({ useSession: () => ({ token: 't', employee: { full_name: 'Ayu' } }) }))
vi.mock('@/features/shelia/useToday', () => ({
  useToday: () => { const [today] = useState(() => day.today); return { today, shifts: [], loading: false, reload: vi.fn(), error: '' } },
}))
vi.mock('@/features/shelia/SheliaCard', () => ({ SheliaCard: () => null, sheliaDone: (t: any) => t?.status === 'checked_in' }))
vi.mock('@/features/maganghub/MagangHubCard', () => ({
  MagangHubCard: ({ onSentAt }: { onSentAt?: (s: string | null) => void }) => {
    const [v, setV] = useState('')
    useEffect(() => { onSentAt?.(day.sentAt) }, []) // eslint-disable-line react-hooks/exhaustive-deps
    return <textarea aria-label="Aktivitas" value={v} onChange={(e) => setV(e.target.value)} />
  },
}))
const extRemind = vi.fn()
vi.mock('@/lib/extension', () => ({ extRemind: (m: unknown) => extRemind(m), useExtension: () => ({ version: null }) }))
const report = vi.fn()
vi.mock('@/features/remind/useRemindReport', () => ({ useRemindReport: (p: unknown) => report(p) }))

afterEach(() => { vi.useRealTimers(); extRemind.mockClear(); report.mockClear() })

describe('Absen across midnight', () => {
  it("starts the new day empty and never reports yesterday's done flags as today's", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T16:59:30Z')) // 23.59.30 WIB, everything done today
    const { default: Absen } = await import('./Absen')
    render(<Absen />)
    fireEvent.change(screen.getByRole('textbox', { name: 'Aktivitas', hidden: true }), { target: { value: 'teks kemarin' } })
    day.today = null; day.sentAt = null // what the backends say for the new day
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(screen.getByRole('textbox', { name: 'Aktivitas', hidden: true })).toHaveValue('')
    const newDay = report.mock.calls.map(([p]) => p as any).filter((p) => p.date === '2026-12-15')
    expect(newDay.length).toBeGreaterThan(0)
    expect(newDay.some((p) => p.log || p.sheliaToday)).toBe(false)
    expect(extRemind.mock.calls.some(([m]) => (m as any).status?.date === '2026-12-15')).toBe(false)
  })
})
