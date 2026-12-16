import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Toaster, toast } from 'sonner'
import { clearLog, loggedFetch } from '@/lib/apiLog'
import LogApi from './LogApi'

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
const realMatchMedia = window.matchMedia

beforeEach(async () => {
  toast.dismiss()
  act(() => { clearLog() })
  const answers = [
    json({ data: 1 }),
    json({ message: 'Lokasi di luar area', error_code: 'ERR-HR-001', bypass_token: 'rahasia' }, 422),
    json({ data: [] }),
  ]
  vi.stubGlobal('fetch', vi.fn(async () => answers.shift() ?? json({ data: 2 })))
  await act(async () => {
    await loggedFetch('/api/v2/attendance/user/today', { action: 'Absen masuk', method: 'POST' })
    await loggedFetch('/api/v2/attendance/check-in', { action: 'Absen masuk', method: 'POST', body: JSON.stringify({ username: '2024110012' }) })
    await loggedFetch('/maganghub-api/v1/daily-logs?page=1', { action: 'Riwayat' })
  })
})
afterEach(() => { vi.unstubAllGlobals(); window.matchMedia = realMatchMedia })

const ui = () => render(<><LogApi /><Toaster /></>)
const detail = () => screen.getByRole('region', { name: /Detail panggilan/ })

describe('Log API', () => {
  it('counts the calls and the failures in this tab', () => {
    ui()
    expect(screen.getByText('3 panggilan di tab ini, 1 gagal')).toBeInTheDocument()
  })

  it('one card per action; the failed card and the newest card are open, a click folds and stays folded', async () => {
    ui()
    const card = screen.getByRole('button', { name: /Absen masuk.*2 panggilan/ })
    expect(card).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: /^Riwayat/ })).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(screen.getByRole('button', { name: /^Riwayat/ }))
    expect(screen.getByRole('button', { name: /^Riwayat/ })).toHaveAttribute('aria-expanded', 'false')
    await act(async () => { await loggedFetch('/api/x', { action: 'Lain' }) })
    expect(screen.getByRole('button', { name: /^Riwayat/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens on the newest failure: cause with code, Respons first, the hidden value named', () => {
    ui()
    expect(within(detail()).getByRole('heading', { name: 'Kirim absen masuk' })).toBeInTheDocument()
    expect(detail()).toHaveTextContent('Lokasi di luar area · ERR-HR-001')
    expect(within(detail()).getByRole('tab', { name: /Respons/ })).toHaveAttribute('data-state', 'active')
    expect(within(detail()).getByRole('tab', { name: /Respons/ })).toHaveTextContent('1')
    expect(detail()).toHaveTextContent('1 nilai disembunyikan: bypass_token')
    expect(detail()).toHaveTextContent('Sebelum panggilan ini')
    expect(screen.getByRole('button', { name: /Kirim absen masuk/, current: true })).toBeInTheDocument()
  })

  it('a new call never changes the open detail; when a call is picked, new calls wait behind a pill', async () => {
    ui()
    fireEvent.click(screen.getByRole('button', { name: /verifikasi wajah/ }))
    await act(async () => { await loggedFetch('/api/y', { action: 'Baru' }) })
    expect(within(detail()).getByRole('heading', { name: 'Status verifikasi wajah' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Baru/ })).toBeNull() // held back: nothing moves above the reader
    fireEvent.click(screen.getByRole('button', { name: '1 panggilan baru' }))
    expect(screen.getByRole('button', { name: /^Baru/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /panggilan baru/ })).toBeNull()
  })

  it('Salin laporan copies masked plain text', async () => {
    const writeText = vi.fn(async () => {})
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    ui()
    fireEvent.click(within(detail()).getByRole('button', { name: 'Salin laporan' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    const t = (writeText.mock.calls[0] as unknown as string[])[0]
    expect(t).toContain('Lokasi di luar area · ERR-HR-001')
    expect(t).not.toContain('rahasia')
    expect(t).not.toContain('2024110012')
  })

  it('search finds an error code; Hanya gagal follows the source; the filter line offers Hapus filter', () => {
    ui()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari' }), { target: { value: 'ERR-HR-001' } })
    expect(screen.getAllByTestId('log-row')).toHaveLength(1)
    expect(screen.getByText('1 dari 3 panggilan')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hapus filter' }))
    expect(screen.getAllByTestId('log-row')).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: 'MagangHub' }))
    expect(screen.getByRole('button', { name: /Hanya gagal/ })).toHaveTextContent('0')
  })

  it('on a phone: the list, then the detail as its own view with Kembali ke daftar', () => {
    window.matchMedia = ((q: string) => ({ matches: q === '(max-width: 767px)', addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
    ui()
    expect(screen.queryByRole('region', { name: /Detail panggilan/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /verifikasi wajah/ }))
    expect(within(detail()).getByRole('heading', { name: 'Status verifikasi wajah' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Kembali ke daftar' }))
    expect(screen.getAllByTestId('log-row').length).toBe(3)
  })

  it('Bersihkan can be undone', async () => {
    ui()
    fireEvent.click(screen.getByRole('button', { name: 'Bersihkan' }))
    expect(screen.getByText(/Belum ada panggilan di tab ini/)).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Batalkan' }))
    expect(await screen.findByText('3 panggilan di tab ini, 1 gagal')).toBeInTheDocument()
  })

  it('a running call shows Menunggu', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    ui()
    act(() => { void loggedFetch('/api/slow', { action: 'Lambat' }) })
    expect(await screen.findByText('Menunggu')).toBeInTheDocument()
  })
})
