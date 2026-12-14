import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'

// The cards are stubbed: this test is only about what the page does when the day changes.
const reload = vi.fn()
vi.mock('@/features/session/SessionProvider', () => ({ useSession: () => ({ token: 't', employee: { full_name: 'Ayu' } }) }))
vi.mock('@/features/shelia/useToday', () => ({ useToday: () => ({ today: { status: 'checked_in', next_action: 'check_out', sessions: [] }, shifts: [], loading: false, reload, error: '' }) }))
vi.mock('@/features/shelia/SheliaCard', () => ({ SheliaCard: () => null, sheliaDone: () => true }))
vi.mock('@/features/maganghub/MagangHubCard', () => ({
  // Holds a typed text in its own state, like the real card holds the three texts.
  MagangHubCard: () => { const [v, setV] = useState(''); return <textarea aria-label="Aktivitas" value={v} onChange={(e) => setV(e.target.value)} /> },
}))
vi.mock('@/lib/extension', () => ({ extRemind: vi.fn() }))
vi.mock('@/features/remind/useRemindReport', () => ({ useRemindReport: vi.fn() }))

afterEach(() => { vi.useRealTimers(); reload.mockClear() })

describe('Absen across midnight', () => {
  it("starts the new day with an empty log form and fresh Shelia status, never yesterday's texts", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T16:59:30Z')) // 23.59.30 WIB
    const { default: Absen } = await import('./Absen')
    render(<Absen />)
    fireEvent.change(screen.getByRole('textbox', { name: 'Aktivitas' }), { target: { value: 'teks kemarin' } })
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(screen.getByRole('textbox', { name: 'Aktivitas' })).toHaveValue('')
    expect(reload).toHaveBeenCalled()
  })
})
