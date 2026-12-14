import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Riwayat from './Riwayat'
import { saveSession } from '@/lib/shelia'
import { SessionProvider } from '@/features/session/SessionProvider'

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
const row = (d: string, o: object = {}) => ({ attendance_date: `${d} 00:00:00`, status: 'checked_out', shift: { name: 'Pagi' },
  check_in: { check_in_time: `${d} 08:01:00`, status: 'checked_in' }, check_out: { check_out_time: `${d} 17:02:00` }, ...o })
const NOV = [row('2026-11-03'), row('2026-11-10'), row('2026-11-12', { status: 'checked_in', check_out: null })]
const log = (d: string, state = 'APPROVED') => ({ date: d, status: 'PRESENT', state, created_at: `${d}T13:05:00`, activity_log: `Aktivitas ${d}`, lesson_learned: 'Belajar token', obstacles: 'Tidak ada' })
const LOGS = [log('2026-11-12'), log('2026-11-10', 'REJECTED'), log('2026-11-03')]

type Answer = (url: string) => Response | Promise<Response>
function stub(answer?: Answer) {
  const f = vi.fn(async (url: string) => {
    if (answer) return answer(url)
    if (url.includes('daily-logs')) return json({ data: url.includes('page=1') ? LOGS : [], total: LOGS.length })
    if (url.startsWith('https://script.google.com')) return json({ status: 'success', data: { dailyActivities: [
      { Date: 'Selasa, 3 November 2026', Start: '08:00', End: '17:00', Activities: 'Aktivitas 2026-11-03', 'Status Review': 'Menunggu' }] } })
    return json({ data: url.includes('2026-11') ? NOV : [] })
  })
  vi.stubGlobal('fetch', f)
  return f
}
const ui = () => render(<MemoryRouter><SessionProvider><Riwayat /></SessionProvider></MemoryRouter>)
const grid = () => screen.getByRole('grid', { name: /Kalender November 2026/ })
const cell = (d: number) => within(grid()).getByRole('gridcell', { name: new RegExp(`^\\w+, ${d} November\\.`) })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-17T03:00:00Z')) // Selasa 17 November, 10.00 WIB
  saveSession('tok', { full_name: 'Budi' })
  localStorage.setItem('maganghub.token', 'mh')
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); localStorage.clear() })

describe('Riwayat', () => {
  it('one state per day: the headline, the cell sentence and the word on problem days', async () => {
    stub(); ui()
    expect(await screen.findByText('1 dari 11 hari kerja lengkap')).toBeInTheDocument()
    expect(cell(3)).toHaveAccessibleName('Selasa, 3 November. Lengkap. 3 dari 3 tugas.')
    expect(cell(10)).toHaveTextContent('Log ditolak')
    expect(cell(12)).toHaveTextContent('Belum check-out')
    expect(cell(7)).toHaveAccessibleName(/Sabtu, 7 November\. Tidak dihitung\./)
  })

  it('the calendar is one Tab stop; arrow keys move the selected day', async () => {
    stub(); ui()
    await screen.findByText('1 dari 11 hari kerja lengkap')
    const cells = within(grid()).getAllByRole('gridcell').filter((c) => c.tabIndex === 0)
    expect(cells).toHaveLength(1)
    expect(cells[0]).toHaveAccessibleName(/17 November/)
    fireEvent.keyDown(cells[0], { key: 'ArrowLeft' })
    await waitFor(() => expect(document.activeElement).toBe(cell(16)))
    fireEvent.keyDown(cell(16), { key: 'ArrowUp' })
    await waitFor(() => expect(document.activeElement).toBe(cell(9)))
    expect(screen.getByRole('heading', { level: 2, name: /Senin, 9 November 2026/ })).toBeInTheDocument()
  })

  it('the day detail: weekday, state, Shelia times as HH.MM, the texts with Salin, the Logbook block', async () => {
    localStorage.setItem('logbook.auth', JSON.stringify({ email: 'a@b.c', pin: '012345', user: { userId: 'u', nama: 'B', mentorId: 'm' } }))
    stub(); ui()
    await screen.findByText(/hari kerja lengkap/)
    fireEvent.click(cell(3))
    const detail = screen.getByRole('region', { name: /Detail/ })
    expect(within(detail).getByRole('heading', { level: 2, name: 'Selasa, 3 November 2026' })).toBeInTheDocument()
    expect(detail).toHaveTextContent('Lengkap')
    expect(detail).toHaveTextContent('08.01')
    expect(detail).toHaveTextContent('17.02')
    expect(within(detail).getAllByRole('button', { name: /^Salin/ }).length).toBeGreaterThanOrEqual(3)
    expect(await within(detail).findByText('08.00 sampai 17.00')).toBeInTheDocument()
    expect(detail).toHaveTextContent('Menunggu')
  })

  it('Perlu tindakan: a rejected log offers Salin teks and Buka MagangHub; a missed check-out offers Salin and the HR line', async () => {
    const writeText = vi.fn(async () => {})
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    stub(); ui()
    const card = await screen.findByRole('region', { name: /Perlu tindakan/ })
    expect(within(card).getByText(/Log 10 Nov ditolak/)).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'Buka MagangHub' })).toHaveAttribute('href', 'https://monev.maganghub.kemnaker.go.id/')
    fireEvent.click(within(within(card).getByText(/Log 10 Nov ditolak/).parentElement!).getByRole('button', { name: 'Salin teks' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Aktivitas 2026-11-10')))
    expect(within(card).getByText(/Belum check-out 12 Nov/)).toBeInTheDocument()
    expect(within(card).getByText('Ajukan koreksi lewat aplikasi Shelia atau HR.')).toBeInTheDocument()
  })

  it('Sorot: a summary item dims the days that do not match', async () => {
    stub(); ui()
    await screen.findByText('1 dari 11 hari kerja lengkap')
    const t = screen.getByRole('button', { name: /Perlu tindakan 2/ })
    fireEvent.click(t)
    expect(t).toHaveAttribute('aria-pressed', 'true')
    expect(cell(10)).not.toHaveAttribute('data-dim')
    expect(cell(3)).toHaveAttribute('data-dim')
  })

  it('month change keeps the grid and ignores a late answer', async () => {
    let releaseOct!: () => void
    stub((url) => {
      if (url.includes('daily-logs')) return json({ data: [] })
      if (url.includes('2026-10')) return new Promise((r) => { releaseOct = () => r(json({ data: [row('2026-11-03', { status: 'absent' })] })) })
      return json({ data: NOV })
    })
    ui()
    await screen.findByText(/hari kerja lengkap/)
    fireEvent.click(screen.getByRole('button', { name: 'Bulan sebelumnya' }))
    expect(screen.getByRole('grid', { name: /Kalender Oktober 2026/ })).toBeInTheDocument() // the grid stays while loading
    fireEvent.click(screen.getByRole('button', { name: 'Bulan ini' }))
    await screen.findByText(/hari kerja lengkap/)
    releaseOct()
    await new Promise((r) => setTimeout(r, 20))
    expect(cell(3)).toHaveAccessibleName(/Selasa, 3 November\. Belum lengkap\./) // November's answer, not October's
    expect(screen.getByText('0 dari 11 hari kerja lengkap')).toBeInTheDocument()
  })

  it('a failed MagangHub load says so with Coba lagi; its marks are unknown, not missing', async () => {
    let fail = true
    stub((url) => (url.includes('daily-logs') ? (fail ? json({}, 500) : json({ data: LOGS, total: 3 })) : json({ data: url.includes('2026-11') ? NOV : [] })))
    ui()
    expect(await screen.findByText(/Log MagangHub tidak dimuat/)).toBeInTheDocument()
    expect(cell(3)).toHaveAccessibleName(/Lengkap/)
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }))
    expect(await screen.findByText('1 dari 11 hari kerja lengkap')).toBeInTheDocument()
  })

  it('not connected: says what to connect, with a link to Hari ini', async () => {
    localStorage.removeItem('maganghub.token')
    stub(); ui()
    expect(await screen.findByText('Hubungkan MagangHub untuk menghitung log.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Buka Hari ini' })[0]).toHaveAttribute('href', '/')
  })

  it('weekend cells carry no day name (the column says it); holidays keep theirs', async () => {
    stub(); ui()
    await screen.findByText(/hari kerja lengkap/)
    expect(cell(7)).not.toHaveTextContent('Sabtu')
  })

  it('PageUp goes to the same day of the previous month', async () => {
    stub(); ui()
    await screen.findByText(/hari kerja lengkap/)
    fireEvent.keyDown(cell(17), { key: 'PageUp' })
    expect(await screen.findByRole('grid', { name: /Kalender Oktober 2026/ })).toBeInTheDocument()
    await waitFor(() => expect(document.activeElement).toHaveAccessibleName(/17 Oktober/))
  })

  it('day cells are gridcell elements, not buttons with a gridcell role; Enter selects', async () => {
    stub(); ui()
    await screen.findByText(/hari kerja lengkap/)
    expect(cell(3).tagName).not.toBe('BUTTON')
    fireEvent.keyDown(cell(3), { key: 'Enter' })
    expect(screen.getByRole('heading', { level: 2, name: 'Selasa, 3 November 2026' })).toBeInTheDocument()
  })

  it('the detail says unknown, not missing, when MagangHub failed', async () => {
    stub((url) => (url.includes('daily-logs') ? json({}, 500) : json({ data: url.includes('2026-11') ? NOV : [] })))
    ui()
    await screen.findByText(/Log MagangHub tidak dimuat/)
    fireEvent.click(cell(3))
    const detail = screen.getByRole('region', { name: /Detail/ })
    expect(detail).toHaveTextContent('Log tidak diketahui')
    expect(detail).not.toHaveTextContent('Tidak ada log')
  })

  it('the page cap: logs before a date are not loaded, with Muat lagi, and newer days still count', async () => {
    const many = Array.from({ length: 10 }, (_, p) => Array.from({ length: 30 }, () => log(`2026-11-${String(30 - (p % 3)).padStart(2, '0')}`)))
    stub((url) => {
      if (url.includes('daily-logs')) { const p = Number(new URL(url, 'http://x').searchParams.get('page')); return json({ data: many[p - 1] ?? [], total: 999 }) }
      return json({ data: url.includes('2026-11') ? NOV : [] })
    })
    ui()
    expect(await screen.findByText(/Log sebelum \d+ Nov tidak dimuat\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Muat lagi' })).toBeInTheDocument()
    expect(screen.queryByText(/tanda ✓/)).toBeNull()
  })

  it('a month with no record at all is an empty month, not a month of Belum lengkap', async () => {
    stub((url) => (url.includes('daily-logs') ? json({ data: LOGS, total: 3 }) : json({ data: url.includes('2026-11') ? NOV : [] })))
    ui()
    await screen.findByText(/hari kerja lengkap/)
    fireEvent.click(screen.getByRole('button', { name: 'Bulan sebelumnya' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bulan sebelumnya' }))
    expect(await screen.findByText('Belum ada catatan di September 2026.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ke bulan ini' })).toBeInTheDocument()
    expect(screen.queryByText(/0 dari \d+ hari kerja lengkap/)).toBeNull()
  })

  it('while a month loads, cells do not claim a state', async () => {
    stub((url) => (url.includes('2026-10') ? new Promise(() => {}) : url.includes('daily-logs') ? json({ data: LOGS, total: 3 }) : json({ data: NOV })))
    ui()
    await screen.findByText(/hari kerja lengkap/)
    fireEvent.click(screen.getByRole('button', { name: 'Bulan sebelumnya' }))
    const c = within(screen.getByRole('grid', { name: /Kalender Oktober 2026/ })).getByRole('gridcell', { name: /^Jumat, 2 Oktober/ })
    expect(c).toHaveAccessibleName('Jumat, 2 Oktober. Memuat.')
    expect(screen.queryByText(/0 dari 0/)).toBeNull()
  })

  it('no dashes in the copy', async () => {
    stub(); ui()
    await screen.findByText(/hari kerja lengkap/)
    expect(document.body.textContent).not.toMatch(/[–—]/)
  })

  it('on a phone: no Pekan column, no words in the cells, and the legend is an Arti tanda disclosure', async () => {
    const real = window.matchMedia
    window.matchMedia = ((q: string) => ({ matches: q === '(max-width: 767px)', addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
    try {
      stub(); ui()
      await screen.findByText(/hari kerja lengkap/)
      expect(screen.queryByRole('columnheader', { name: 'Pekan' })).toBeNull()
      expect(cell(10)).not.toHaveTextContent('Log ditolak')
      expect(screen.getByText('Arti tanda').tagName).toBe('SUMMARY')
    } finally { window.matchMedia = real }
  })

  it('a month change runs inside a view transition when motion is allowed', async () => {
    const start = vi.fn((cb: () => void) => { cb(); return { ready: Promise.resolve(), finished: Promise.resolve(), updateCallbackDone: Promise.resolve() } })
    Object.assign(document, { startViewTransition: start })
    try {
      stub(); ui()
      await screen.findByText(/hari kerja lengkap/)
      fireEvent.click(screen.getByRole('button', { name: 'Bulan sebelumnya' }))
      expect(start).toHaveBeenCalledTimes(1)
    } finally { delete (document as { startViewTransition?: unknown }).startViewTransition }
  })
})
