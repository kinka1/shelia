import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { act } from 'react'
import { toast, Toaster } from 'sonner'
import UbahAbsen from './UbahAbsen'
import { saveSession } from '@/lib/shelia'
import { SessionProvider } from '@/features/session/SessionProvider'

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
const ROWS = [
  { id: 'u1', attendance_date: '2026-11-18 00:00:00', status: 'late', employee: { full_name: 'Budi' },
    check_in_record: { check_in_time: '2026-11-18T01:40:00.000000Z' }, check_out_record: null },
  { id: 'u2', attendance_date: '2026-11-18 00:00:00', status: 'absent', employee: { full_name: 'Sari' },
    check_in_record: null, check_out_record: null },
  { id: 'u3', attendance_date: '2026-11-18 00:00:00', status: 'checked_in', employee: { full_name: 'Rina' },
    check_in_record: { check_in_time: '2026-11-18T00:50:00.000000Z' }, check_out_record: null, needs_hr_review: true, hr_review_status: 'pending' },
  { id: 'u4', attendance_date: '2026-11-18 00:00:00', status: 'checked_in', employee: { full_name: 'Andi', nik: '777' },
    check_in_record: { check_in_time: '2026-11-18T00:55:00.000000Z' }, check_out_record: null },
]

function stub(patch: () => Response = () => json({ status: 'success', data: {} }), roles: string[] = []) {
  const f = vi.fn(async (url: string, init?: RequestInit) =>
    String(url).startsWith('/api/me/access') ? json({ data: { roles } })
      : init?.method === 'PATCH' ? patch() : json({ data: { data: ROWS } }))
  vi.stubGlobal('fetch', f)
  return f
}
const lists = (f: ReturnType<typeof stub>) => f.mock.calls.filter(([u]) => String(u).endsWith('/admin/attendances'))
const Where = () => <p data-testid="where">{useLocation().search}</p>
const ui = () => render(
  <MemoryRouter initialEntries={['/ubah-absen']}>
    <Toaster />
    <Where />
    <SessionProvider>
      <Routes>
        <Route path="/" element={<p>HOME</p>} />
        <Route path="/ubah-absen" element={<UbahAbsen />} />
      </Routes>
    </SessionProvider>
  </MemoryRouter>,
)
const open = async (name: string) => {
  fireEvent.click(await screen.findByRole('button', { name: `Ubah absen ${name}` }))
  return screen.findByRole('dialog')
}
const body = (f: ReturnType<typeof stub>, i = -1) => JSON.parse(lists(f).at(i)![1]!.body as string)
const patches = (f: ReturnType<typeof stub>) => f.mock.calls.filter(([, i]) => i?.method === 'PATCH')
/** Edit Budi to 07.55 on time and press Simpan; the save is then held. */
async function saveBudi() {
  const d = await open('Budi')
  fireEvent.change(within(d).getByLabelText('Jam masuk'), { target: { value: '07:55' } })
  fireEvent.click(within(d).getByRole('radio', { name: 'Tepat waktu' }))
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], now: new Date('2026-11-18T03:00:00Z') })
  fireEvent.click(within(d).getByRole('button', { name: 'Simpan' }))
}
const pass = async (ms: number) => {
  await act(async () => { vi.advanceTimersByTime(ms) })
  vi.useRealTimers()
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-18T03:00:00Z'))
  saveSession('tok', { full_name: 'Andi', role_name: 'Superadmin', nik: '777' })
  toast.dismiss()
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); localStorage.clear() })

describe('UbahAbsen', () => {
  it('lists with labels and times', async () => {
    const f = stub()
    ui()
    const budi = (await screen.findByText('Budi')).closest('tr')!
    expect(within(budi).getByText('08.40')).toBeInTheDocument()
    expect(within(budi).getByText('Terlambat')).toBeInTheDocument()
    const sari = screen.getByText('Sari').closest('tr')!
    expect(within(sari).getByText('Belum masuk')).toBeInTheDocument()
    expect(within(sari).getByText('Tidak hadir')).toBeInTheDocument()
    expect(body(f, 0)).toMatchObject({ start_date: '2026-11-18', end_date: '2026-11-18' })
  })

  it('status chips count and filter, and the URL keeps them', async () => {
    stub()
    ui()
    await screen.findByText('Budi')
    fireEvent.click(screen.getByRole('button', { name: 'Terlambat 1' }))
    expect(screen.getByText('Budi')).toBeInTheDocument()
    expect(screen.queryByText('Sari')).toBeNull()
    expect(screen.getByTestId('where')).toHaveTextContent('status=terlambat')
    expect(screen.getByRole('button', { name: 'Direview HR 1' })).toBeInTheDocument()
  })

  it('Kemarin loads yesterday and 7 hari loads the week with a date column', async () => {
    const f = stub()
    ui()
    await screen.findByText('Budi')
    fireEvent.click(screen.getByRole('button', { name: 'Kemarin' }))
    await waitFor(() => expect(body(f)).toMatchObject({ start_date: '2026-11-17', end_date: '2026-11-17' }))
    fireEvent.click(screen.getByRole('button', { name: '7 hari' }))
    await waitFor(() => expect(body(f)).toMatchObject({ start_date: '2026-11-11', end_date: '2026-11-17' }))
    expect(await screen.findByRole('columnheader', { name: 'Tanggal' })).toBeInTheDocument()
  })

  it('locks HR review and own rows before saving', async () => {
    stub()
    ui()
    expect(await screen.findByRole('button', { name: 'Ubah absen Rina' })).toBeDisabled()
    expect(within(screen.getByText('Rina').closest('tr')!).getAllByText('Direview HR').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Ubah absen Andi' })).toBeDisabled()
    expect(within(screen.getByText('Andi').closest('tr')!).getByText('Absen Anda')).toBeInTheDocument()
  })

  it('a save waits 10 s; Batalkan sends nothing', async () => {
    const f = stub()
    ui()
    await saveBudi()
    expect(patches(f)).toHaveLength(0)
    await act(async () => { vi.advanceTimersByTime(100) }) // the toast renders on a short timer
    fireEvent.click(screen.getByRole('button', { name: 'Batalkan' }))
    await pass(11_000)
    expect(patches(f)).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Ubah absen Budi' })).toBeEnabled()
  })

  it('a save sends after 10 s, keeps the record family and updates the row in place', async () => {
    const f = stub()
    ui()
    await saveBudi()
    expect(screen.getByRole('button', { name: 'Ubah absen Budi' })).toBeDisabled() // held: cannot be opened again
    await pass(10_000)
    await waitFor(() => expect(patches(f)).toHaveLength(1))
    expect(String(patches(f)[0][0])).toMatch(/\/v2\/attendance\/admin\/u1\/check-in$/)
    expect(JSON.parse(patches(f)[0][1]!.body as string)).toEqual({ check_in_time: '2026-11-18 07:55', status: 'checked_in' })
    const budi = screen.getByRole('cell', { name: 'Budi' }).closest('tr')!
    expect(await within(budi).findByText('07.55')).toBeInTheDocument()
    expect(within(budi).getByText(/Diubah \d\d\.\d\d oleh Anda/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cari Budi' })).toBeInTheDocument() // Terakhir diubah
    expect(lists(f)).toHaveLength(1)
  })

  it('a network failure says the result is not known', async () => {
    stub(() => { throw new TypeError('Failed to fetch') })
    ui()
    await saveBudi()
    await pass(10_000)
    const budi = screen.getByRole('cell', { name: 'Budi' }).closest('tr')!
    expect(await within(budi).findByText(/Hasil belum pasti/)).toBeInTheDocument()
  })

  it('a refusal shows on the row with Ubah lagi', async () => {
    const f = stub(() => json({ status: 'error', message: 'Jam masuk tidak valid', error_code: 'ERR-VAL-001' }, 422))
    ui()
    await saveBudi()
    await pass(10_000)
    const budi = screen.getByText('Budi').closest('tr')!
    expect(await within(budi).findByText(/Jam masuk tidak valid/)).toBeInTheDocument()
    expect(within(budi).getByRole('button', { name: 'Ubah lagi' })).toBeInTheDocument()
    expect(lists(f)).toHaveLength(1)
  })

  it('rows of the previous date cannot be edited while the new date loads', async () => {
    let n = 0
    vi.stubGlobal('fetch', vi.fn(async (url: string) => String(url).startsWith('/api/me/access') ? json({ data: { roles: [] } })
      : n++ === 0 ? json({ data: { data: ROWS } }) : new Promise<Response>(() => {})))
    ui()
    expect(await screen.findByRole('button', { name: 'Ubah absen Budi' })).toBeEnabled()
    fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: '2026-11-17' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ubah absen Budi' })).toBeDisabled())
  })

  it('says when not every record of the day arrived', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => String(url).startsWith('/api/me/access') ? json({ data: { roles: [] } })
      : json({ data: { data: ROWS, meta: { total: 140 } } })))
    ui()
    expect(await screen.findByText(/Menampilkan 4 dari 140/)).toBeInTheDocument()
  })

  it('an expired session during the access check sends home (no useless retry)', async () => {
    saveSession('tok', { full_name: 'Andi', role_name: 'Administrator' })
    vi.stubGlobal('fetch', vi.fn(async (url: string) => String(url).startsWith('/api/me/access') ? json({ message: 'Unauthenticated.' }, 401) : json({ data: { data: ROWS } })))
    ui()
    expect(await screen.findByText('HOME')).toBeInTheDocument()
    expect(screen.queryByText(/Belum bisa memeriksa akses admin/)).toBeNull()
  })

  it('a failed access check says so with a retry, instead of sending a Superadmin home', async () => {
    saveSession('tok', { full_name: 'Andi', role_name: 'Administrator' })
    let fail = true
    vi.stubGlobal('fetch', vi.fn(async (url: string) => String(url).startsWith('/api/me/access')
      ? (fail ? json({}, 500) : json({ data: { roles: ['Superadmin'] } })) : json({ data: { data: ROWS } })))
    ui()
    expect(await screen.findByText(/Belum bisa memeriksa akses admin/)).toBeInTheDocument()
    expect(screen.queryByText('HOME')).toBeNull()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }))
    expect(await screen.findByText('Budi')).toBeInTheDocument()
  })

  it('a non-Superadmin is sent home', async () => {
    saveSession('tok', { full_name: 'Budi', role_name: 'Administrator' })
    const f = stub(undefined, ['Supervisor'])
    ui()
    expect(await screen.findByText('HOME')).toBeInTheDocument()
    expect(lists(f)).toHaveLength(0)
  })

  it('Superadmin from /me/access roles opens the page', async () => {
    saveSession('tok', { full_name: 'Andi', role_name: 'Administrator' })
    stub(undefined, ['Patrol Supervisor', 'Superadmin'])
    ui()
    expect(await screen.findByText('Budi')).toBeInTheDocument()
  })
})
