import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useEffect } from 'react'
import { Toaster } from 'sonner'
import { DayProvider, useDayOpen } from '@/features/today/dayContext'
import Absen, { remindStatus } from './Absen'

// The cards are stubbed: these tests are about the page (timeline, panel choice, count), not the forms.
const st = vi.hoisted(() => ({
  today: null as any, token: 't' as string | null,
  mh: { connected: true, sentAt: null as string | null }, lb: { connected: false, sent: false, error: false },
  report: { sent: (_: string | null) => {} },
}))
vi.mock('@/features/session/SessionProvider', () => ({ useSession: () => ({ token: st.token, employee: { full_name: 'Ayu' } }) }))
vi.mock('@/features/shelia/useToday', () => ({ useToday: () => ({ today: st.today, shifts: [], loading: false, reload: vi.fn(), error: '' }) }))
vi.mock('@/features/shelia/SheliaCard', () => ({ SheliaCard: () => <h2>Absen masuk</h2> }))
vi.mock('@/features/session/LoginPage', () => ({ default: () => <h2>Masuk ke Shelia</h2> }))
vi.mock('@/features/maganghub/MagangHubCard', () => ({
  MagangHubCard: ({ onSentAt, onConnected, onLogbook }: any) => {
    useEffect(() => { onConnected?.(st.mh.connected); onSentAt?.(st.mh.sentAt); onLogbook?.(st.lb); st.report.sent = (s) => onSentAt?.(s) }, []) // eslint-disable-line react-hooks/exhaustive-deps
    return <><h2>Log harian</h2><textarea aria-label="Aktivitas" /></>
  },
}))
vi.mock('@/features/remind/useRemindMe', () => ({ useRemindMe: () => ({ me: null, reload: vi.fn() }) }))
const report = vi.hoisted(() => vi.fn())
vi.mock('@/features/remind/useRemindReport', () => ({ useRemindReport: (p: unknown) => report(p) }))
vi.mock('@/lib/extension', () => ({ extRemind: vi.fn(), useExtension: () => ({ version: '1.2.7' }) }))

const MON = '2026-12-14'
const notIn = { status: 'not_checked_in', next_action: 'check_in', sessions: [] }
const inNow = { status: 'checked_in', next_action: 'check_out', sessions: [{ work_date: MON, check_in_time: `${MON} 07:41:00`, shift: { check_out_start_at: `${MON} 17:00:00` } }] }
const Count = () => <output aria-label="open">{String(useDayOpen())}</output>
const ui = () => render(<DayProvider><Absen /><Count /></DayProvider>)
const panel = (name: string) => screen.getByRole('heading', { name, hidden: true }).closest('[data-panel]') as HTMLElement

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${MON}T02:00:00Z`)) // Monday 09.00 WIB
  Object.assign(st, { today: notIn, token: 't', mh: { connected: true, sentAt: null }, lb: { connected: false, sent: false, error: false } })
})
afterEach(() => vi.useRealTimers())

describe('Hari ini', () => {
  it('shows "Hari ini", the long date and "1 dari 2" with a 2-segment bar (check-out is optional)', () => {
    st.today = inNow
    ui()
    expect(screen.getByRole('heading', { level: 1, name: 'Hari ini' })).toBeInTheDocument()
    expect(screen.getByText('Senin, 14 Desember 2026')).toBeInTheDocument()
    expect(screen.getByText('1 dari 2 selesai')).toBeInTheDocument()
    expect(screen.getAllByTestId('segment').map((s) => s.dataset.done)).toEqual(['true', 'false'])
  })

  it('the timeline lists Masuk, Log harian, Pulang (and Logbook when connected) with state words', () => {
    st.lb = { connected: true, sent: false, error: false }
    ui()
    const list = screen.getByRole('list', { name: 'Tugas hari ini' })
    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'MasukBelum masuk', 'Log harianBelum diisi', 'LogbookBelum diisi', 'PulangOpsional',
    ])
    expect(within(list).getByRole('button', { name: /Masuk/ })).toHaveAttribute('aria-current', 'step')
  })

  it('the panel follows the next step: Absen masuk before check-in, Log harian after', () => {
    const { unmount } = ui()
    expect(panel('Absen masuk')).toBeVisible()
    expect(panel('Log harian')).not.toBeVisible()
    unmount(); st.today = inNow; ui()
    expect(panel('Log harian')).toBeVisible()
  })

  it('no Shelia login: the login panel', () => {
    st.token = null; st.today = null
    ui()
    expect(panel('Masuk ke Shelia')).toBeVisible()
  })

  it('a click on a timeline row opens that duty panel and focuses its heading', () => {
    ui()
    fireEvent.click(screen.getByRole('button', { name: /Log harian/ }))
    expect(panel('Log harian')).toBeVisible()
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Log harian' }))
  })

  it('does not swap the panel while a field in it has focus', () => {
    st.today = inNow
    ui()
    const field = screen.getByRole('textbox', { name: 'Aktivitas' })
    field.focus()
    act(() => st.report.sent('13.05')) // the log was sent from another device: the next step is now the wait
    expect(panel('Log harian')).toBeVisible()
    expect(document.activeElement).toBe(field)
  })

  it('the live region announces only the duty that changed, with the progress, and nothing on load', () => {
    st.today = inNow
    ui()
    const live = document.querySelector('[aria-live="polite"].sr-only')!
    expect(live.textContent).toBe('')
    act(() => st.report.sent('13:05'))
    expect(live.textContent).toBe('Log harian: Terkirim 13.05. 2 dari 2 selesai.')
  })

  it('publishes the open count to the shell, and nothing on a rest day', () => {
    const { unmount } = ui()
    expect(screen.getByLabelText('open')).toHaveTextContent('2')
    unmount()
    vi.setSystemTime(new Date('2026-12-19T02:00:00Z')) // Saturday
    ui()
    expect(screen.getByLabelText('open')).toHaveTextContent('null')
  })
})

describe('offline and deep links', () => {
  afterEach(() => window.history.replaceState(null, '', '/'))

  it('offline: a banner says what is safe and what waits', () => {
    ui()
    act(() => { window.dispatchEvent(new Event('offline')) })
    expect(screen.getByText('Tidak ada koneksi internet. Teks Anda tersimpan di browser ini. Absen dan kirim log menunggu koneksi.')).toHaveAttribute('role', 'status')
    act(() => { window.dispatchEvent(new Event('online')) })
    expect(screen.getByText('Terhubung lagi. Status diperbarui.')).toHaveAttribute('role', 'status')
  })

  it('?do=log opens the log panel, focuses Aktivitas and removes the parameter', () => {
    window.history.replaceState(null, '', '/?do=log')
    ui()
    expect(panel('Log harian')).toBeVisible()
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Aktivitas' }))
    expect(window.location.search).toBe('')
  })

  it('?do=masuk after check-in says it is done and focuses the h1', async () => {
    st.today = inNow
    window.history.replaceState(null, '', '/?do=masuk')
    render(<DayProvider><Absen /><Toaster /></DayProvider>)
    expect(await screen.findByText('Masuk sudah tercatat 07.41')).toBeInTheDocument()
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Hari ini' }))
  })
})

describe('the completion peak', () => {
  beforeEach(() => localStorage.removeItem('hariini.peak')) // earlier tests in this file can finish a day
  const allIn = { status: 'checked_in', next_action: null, sessions: [{ work_date: MON, check_in_time: `${MON} 07:41:00`, check_out_time: `${MON} 17:05:00`, shift: { check_out_start_at: `${MON} 17:00:00` } }] }
  afterEach(() => localStorage.clear())
  it('runs on the change to done, not on a finished load, and once a day', () => {
    st.today = allIn; st.mh = { connected: true, sentAt: '13:05' }
    const first = ui()
    expect(panel('Semua beres hari ini')).toBeVisible()
    expect(document.querySelector('[data-peak]')).toBeNull() // a reload of a finished day
    first.unmount()
    st.mh = { connected: true, sentAt: null }
    const second = ui()
    act(() => st.report.sent('13:05'))
    expect(document.querySelector('[data-peak]')).not.toBeNull()
    second.unmount()
    st.mh = { connected: true, sentAt: null }
    ui()
    act(() => st.report.sent('13:05'))
    expect(document.querySelector('[data-peak]')).toBeNull() // already shown today
  })
})

describe('the Telegram report', () => {
  it('counts the log as MagangHub only: an unsent Logbook does not hold it back', () => {
    st.mh = { connected: true, sentAt: '13:05' }
    st.lb = { connected: true, sent: false, error: false }
    ui()
    const last = report.mock.calls.at(-1)![0] as { log: boolean }
    expect(last.log).toBe(true)
  })
})

describe('remindStatus (what the reminder extension is told)', () => {
  const d = '2026-11-17'
  it('checked in, not out, no log', () =>
    expect(remindStatus({ status: 'checked_in', next_action: 'check_out' }, false, d)).toEqual({ date: d, masuk: true, pulang: false, log: false }))
  it('all done', () =>
    expect(remindStatus({ status: 'checked_in', next_action: 'done' }, true, d)).toEqual({ date: d, masuk: true, pulang: true, log: true }))
  it('not checked in yet', () =>
    expect(remindStatus({ status: 'absent', next_action: 'check_in' }, false, d)).toEqual({ date: d, masuk: false, pulang: false, log: false }))
})
