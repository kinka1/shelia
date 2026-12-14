import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Toaster, toast } from 'sonner'
import { MagangHubCard } from './MagangHubCard'
import { signOutMh } from '@/lib/maganghub'
import { clearLbAuth } from '@/lib/logbook'
import { stubExt } from '@/test/ext'
import { LB_URL, lbDate } from '@/lib/logbook'

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
const L = 'x'.repeat(100)
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
const fill = () => { for (const n of ['Aktivitas', 'Pembelajaran', 'Kendala']) fireEvent.change(screen.getByRole('textbox', { name: n }), { target: { value: L } }) }
/** MagangHub reads (fetch) answer with these rows; the extension answers `answer` for token/send. */
function setup({ rows = [] as unknown[], answer = (_m: any): any => ({ ok: true, status: 201 }), installed = true, status = 200,
  lb = (_r: any): unknown => ({ status: 'error', message: 'logbook tidak dipakai di tes ini' }) } = {}) {
  vi.stubGlobal('fetch', vi.fn(async (u: string, i?: RequestInit) => (u === LB_URL ? json(await lb(JSON.parse(String(i!.body))))
    : status === 200 ? json({ data: rows, total: rows.length }) : json({}, status))))
  return installed ? stubExt((m) => (m.type === 'hello' ? { ok: true, version: '1.1.0' } : answer(m))) : null
}
const sends = (s: ReturnType<typeof setup>) => s!.mock.calls.filter(([, m]) => m.type === 'send').map(([, m]) => m.body)
const kirim = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Kirim log' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Kirim ke MagangHub' }))
}

beforeEach(() => localStorage.setItem('maganghub.token', 'mh-tok'))
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

type P = { latitude: number; longitude: number }
const shown = (): P => ({ latitude: Number((screen.getByLabelText('Latitude') as HTMLInputElement).value), longitude: Number((screen.getByLabelText('Longitude') as HTMLInputElement).value) })
const near = (a: P, b: P) => { const m = meters(a, b); expect(m).toBeGreaterThanOrEqual(1); expect(m).toBeLessThanOrEqual(5) }
const meters = (a: P, b: P) => Math.hypot((a.latitude - b.latitude) * 111320, (a.longitude - b.longitude) * 111320 * Math.cos(b.latitude * Math.PI / 180))

describe('MagangHubCard form', () => {
  it('gates Kirim log on 100 chars per field', async () => {
    setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    const btn = screen.getByRole('button', { name: 'Kirim log' })
    expect(await screen.findByText('Lengkapi 3 isian lagi')).toBeInTheDocument()
    expect(btn).toBeDisabled()
    fill()
    await waitFor(() => expect(btn).toBeEnabled())
  })

  it('shows sent state when today already has a log', async () => {
    setup({ rows: [{ date: TODAY, created_at: '2026-11-17T08:01:00' }] })
    render(<MagangHubCard />)
    expect(await screen.findByText('Terkirim 08:01')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Aktivitas' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Lihat' })).toBeNull() // just the summary line, nothing to open
    expect(screen.queryByRole('button', { name: 'Generate' })).toBeNull()
  })

  it('locks the date to today and has no Lokasi field', async () => {
    setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    expect(screen.getByLabelText('Tanggal')).toHaveAttribute('readonly')
    expect(screen.queryByLabelText('Lokasi')).toBeNull()
  })

  it('shows the coordinates exactly as sent: 1-5 m off the office', async () => {
    setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    near(shown(), { latitude: -7.308430344545027, longitude: 112.785199930883 })
  })
})

describe('MagangHubCard sending', () => {
  it('sends the office coordinates by default, in one click, once', async () => {
    let finish: (r: any) => void = () => {}
    const s = setup({ answer: (m) => (m.type === 'send' ? new Promise((r) => { finish = r }) : { ok: true, token: 'x' }) })
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fill(); await kirim()
    const btn = screen.getByRole('button', { name: /Mengirim|Kirim ke MagangHub/ })
    fireEvent.click(btn)
    await waitFor(() => expect(sends(s)).toHaveLength(1))
    const sent = sends(s)[0]
    expect(sent).toMatchObject({ date: TODAY, status: 'PRESENT', activity_log: L, lesson_learned: L, obstacles: L, ...shown() })
    // never the exact same point: 1-5 m away from the office
    const m = meters(sent, { latitude: -7.308430344545027, longitude: 112.785199930883 })
    expect(m).toBeGreaterThanOrEqual(1); expect(m).toBeLessThanOrEqual(5)
    finish({ ok: true, status: 201 })
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Periksa sebelum kirim' })).toBeNull())
    expect(localStorage.getItem('maganghub.draft')).toBeNull() // sent: the draft is gone
  })

  it('sends the device GPS position when used', async () => {
    const s = setup()
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude: -7.25, longitude: 112.75, accuracy: 18 } } as GeolocationPosition) } })
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fireEvent.click(screen.getByRole('button', { name: /Gunakan lokasi saya/ }))
    expect(await screen.findByText(/akurasi ± 18 m/)).toBeInTheDocument()
    fill(); await kirim()
    await waitFor(() => expect(sends(s)).toHaveLength(1))
    near(shown(), { latitude: -7.25, longitude: 112.75 })
    expect(sends(s)[0]).toMatchObject(shown())
  })

  it('Ubah returns to the form with the texts kept', async () => {
    setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fill()
    fireEvent.click(await screen.findByRole('button', { name: 'Kirim log' }))
    const review = await screen.findByRole('region', { name: 'Periksa sebelum kirim' })
    expect(review).toHaveTextContent('Hadir')
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Ubah' }))
    expect((screen.getByRole('textbox', { name: 'Aktivitas' }) as HTMLTextAreaElement).value.length).toBeGreaterThanOrEqual(100)
  })

  it('on a phone the Kirim log row sticks above the bottom bar', async () => {
    setup()
    render(<MagangHubCard />)
    const btn = await screen.findByRole('button', { name: 'Kirim log' })
    expect(btn.parentElement!.className).toMatch(/max-md:sticky/)
    expect(btn.parentElement!.className).toMatch(/max-md:bottom-\[calc\(4rem\+env\(safe-area-inset-bottom\)\)\]/)
  })

  it('cancel sends nothing, and nothing ever goes to our server', async () => {
    const s = setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fill()
    fireEvent.click(await screen.findByRole('button', { name: 'Kirim log' }))
    expect(await screen.findByRole('region', { name: 'Periksa sebelum kirim' })).toHaveTextContent('Hadir')
    fireEvent.click(screen.getByRole('button', { name: 'Ubah' }))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Periksa sebelum kirim' })).toBeNull())
    expect(sends(s)).toHaveLength(0)
    const f = globalThis.fetch as unknown as ReturnType<typeof vi.fn>
    expect(f.mock.calls.every(([, i]) => !i || !(i as RequestInit).method || (i as RequestInit).method === 'GET')).toBe(true)
  })

  it('shows MagangHub\'s refusal, and the login hint', async () => {
    let answer: any = { error: 'http', status: 422, message: 'Aktivitas terlalu pendek' }
    setup({ answer: (m) => (m.type === 'send' ? answer : { ok: true, token: 'x' }) })
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fill(); await kirim()
    expect(await screen.findByRole('alert')).toHaveTextContent('Aktivitas terlalu pendek')
    answer = { error: 'login' }
    fireEvent.click(screen.getByRole('button', { name: 'Kirim ulang ke MagangHub' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Login MagangHub'))
  })
})

describe('MagangHubCard gates', () => {
  it('Keluar (account menu) forgets the MagangHub token and does not fetch it back silently', async () => {
    const s = setup({ answer: () => ({ ok: true, token: 'again' }) })
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    act(() => signOutMh())
    expect(await screen.findByRole('button', { name: 'Hubungkan MagangHub' })).toBeInTheDocument()
    expect(localStorage.getItem('maganghub.token')).toBeNull()
    await new Promise((r) => setTimeout(r, 50))
    expect(s!.mock.calls.some(([, m]) => m.type === 'token')).toBe(false)
    expect(localStorage.getItem('maganghub.token')).toBeNull()
  })

  it('Keluar survives a reload: no quiet re-fetch until Hubungkan is clicked', async () => {
    const s = setup({ answer: () => ({ ok: true, token: 'again' }) })
    const first = render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    act(() => signOutMh())
    first.unmount()
    render(<MagangHubCard />) // the page reloaded
    const btn = await screen.findByRole('button', { name: 'Hubungkan MagangHub' })
    await new Promise((r) => setTimeout(r, 50))
    expect(s!.mock.calls.some(([, m]) => m.type === 'token')).toBe(false)
    expect(localStorage.getItem('maganghub.token')).toBeNull()
    fireEvent.click(btn)
    expect(await screen.findByLabelText('Tanggal')).toBeInTheDocument()
    expect(localStorage.getItem('maganghub.token')).toBe('again')
  })

  it('does not flash the install steps while checking for the extension', async () => {
    localStorage.removeItem('maganghub.token')
    setup({ answer: () => ({ error: 'login' }) })
    render(<MagangHubCard />)
    expect(screen.queryByText('Pasang ekstensi dulu')).toBeNull()
    expect(await screen.findByRole('button', { name: 'Hubungkan MagangHub' })).toBeInTheDocument()
  })

  it('Generate fills the three fields', async () => {
    const texts = { activity_log: 'a'.repeat(110), lesson_learned: 'b'.repeat(110), obstacles: 'c'.repeat(110) }
    localStorage.setItem('generate.settings', JSON.stringify({ repo: 'https://github.com/o/r', token: 'T', deepseekKey: 'K' }))
    const gc = await import('@/lib/gitCommits'); const gl = await import('@/lib/generateLog')
    vi.spyOn(gc, 'fetchTodayCommits').mockResolvedValue({ commits: [], trimmed: false })
    vi.spyOn(gl, 'generateLog').mockResolvedValue(texts)
    setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }))
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Aktivitas' })).toHaveValue(texts.activity_log))
    expect(screen.getByRole('textbox', { name: 'Kendala' })).toHaveValue(texts.obstacles)
  })

  it('while Generate runs the fields are greyed and locked, typed text stays, then it is replaced', async () => {
    const texts = { activity_log: 'a'.repeat(110), lesson_learned: 'b'.repeat(110), obstacles: 'c'.repeat(110) }
    localStorage.setItem('generate.settings', JSON.stringify({ repo: 'https://github.com/o/r', token: 'T', deepseekKey: 'K' }))
    const gc = await import('@/lib/gitCommits'); const gl = await import('@/lib/generateLog')
    let release!: (v: any) => void
    vi.spyOn(gc, 'fetchTodayCommits').mockResolvedValue({ commits: [], trimmed: false })
    vi.spyOn(gl, 'generateLog').mockReturnValue(new Promise((r) => { release = r }))
    setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    const box = screen.getByRole('textbox', { name: 'Aktivitas' })
    fireEvent.change(box, { target: { value: 'ketikan saya' } })
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }))
    await waitFor(() => expect(box).toHaveAttribute('readonly'))
    expect(box).toHaveValue('ketikan saya')
    expect(box.className).toMatch(/bg-muted/)
    release(texts)
    await waitFor(() => expect(box).toHaveValue(texts.activity_log))
    await waitFor(() => expect(box).not.toHaveAttribute('readonly'))
  })

  it('Perbarui token greys out and locks the card until it finishes', async () => {
    let answer!: (v: unknown) => void
    setup({ answer: (m) => (m.type === 'token' ? new Promise((r) => { answer = r }) : { ok: true }) })
    const { container } = render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fireEvent.click(screen.getByRole('button', { name: 'Perbarui token' }))
    await waitFor(() => expect(container.querySelector('[inert]')).not.toBeNull())
    expect(container.querySelector('[inert]')).toContainElement(screen.getByRole('textbox', { name: 'Aktivitas' }))
    answer({ error: 'login' })
    await waitFor(() => expect(container.querySelector('[inert]')).toBeNull())
  })
  it('cannot send while checking whether today is already sent', async () => {
    setup()
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {}))) // the check never answers
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fill()
    expect(screen.getByRole('button', { name: 'Kirim log' })).toBeDisabled()
    expect(screen.getByText('Memeriksa log hari ini…')).toBeInTheDocument()
  })

  it('a failed check blocks sending (never assumed "not sent"); Cek lagi retries', async () => {
    let fail = true
    setup()
    vi.stubGlobal('fetch', vi.fn(async () => (fail ? new Response('{}', { status: 500 }) : new Response(JSON.stringify({ data: [] })))))
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fill()
    expect(await screen.findByText('Belum bisa memastikan log hari ini, jadi Phoenix belum mengirim. Ini mencegah log ganda.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Kirim log' })).toBeDisabled()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Cek lagi' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Kirim log' })).toBeEnabled())
  })

  it('a log sent elsewhere meanwhile is caught right before sending: nothing is sent', async () => {
    let rows: unknown[] = []
    const s = setup()
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: rows, total: rows.length }))))
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fill()
    fireEvent.click(await screen.findByRole('button', { name: 'Kirim log' }))
    rows = [{ date: TODAY, created_at: `${TODAY}T09:15:00` }]
    fireEvent.click(await screen.findByRole('button', { name: 'Kirim ke MagangHub' }))
    expect(await screen.findByText('Terkirim 09:15')).toBeInTheDocument()
    expect(sends(s)).toEqual([])
    expect(screen.queryByRole('button', { name: 'Kirim ke MagangHub' })).toBeNull()
  })

  it('without a token: a connect step above the form; the form and its draft stay', async () => {
    localStorage.removeItem('maganghub.token')
    let tokenAnswer: any = { error: 'login' }
    const s = setup({ answer: () => tokenAnswer })
    render(<MagangHubCard />)
    const btn = await screen.findByRole('button', { name: 'Hubungkan MagangHub' })
    expect(screen.getByRole('textbox', { name: 'Aktivitas' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Kirim log' })).toBeDisabled()
    expect(screen.getByText('Hubungkan MagangHub dulu untuk mengirim.')).toBeInTheDocument()
    tokenAnswer = { ok: true, token: 'fresh' }
    fireEvent.click(btn)
    expect(await screen.findByRole('textbox', { name: 'Aktivitas' })).toBeInTheDocument()
    expect(s).toHaveBeenCalledWith(expect.any(String), { type: 'token', interactive: true }, expect.any(Function))
  })

  it('with an expired token: the connect step says so', async () => {
    setup({ status: 401, answer: () => ({ error: 'login' }) })
    render(<MagangHubCard />)
    expect(await screen.findByText('Token MagangHub kedaluwarsa')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Aktivitas' })).toBeInTheDocument()
  })

  it('without the extension and a token: install steps above the form', async () => {
    localStorage.removeItem('maganghub.token')
    setup({ installed: false })
    render(<MagangHubCard />)
    expect(await screen.findByRole('link', { name: /Unduh ekstensi/ })).toHaveAttribute('href', '/phoenix-maganghub.zip')
    expect(screen.getByRole('textbox', { name: 'Aktivitas' })).toBeInTheDocument()
  })

  it('refreshes a missing token silently on load', async () => {
    localStorage.removeItem('maganghub.token')
    const s = setup({ answer: () => ({ ok: true, token: 'fresh' }) })
    render(<MagangHubCard />)
    await waitFor(() => expect(localStorage.getItem('maganghub.token')).toBe('fresh'))
    expect(s).toHaveBeenCalledWith(expect.any(String), { type: 'token', interactive: false }, expect.any(Function))
  })
})

describe('MagangHubCard draft (tab closed and reopened)', () => {
  const draft = (date: string) => JSON.stringify({ date, v: { activity_log: 'aku', lesson_learned: 'belajar', obstacles: 'kendala' }, point: { lat: -6.2, lng: 106.8 } })

  it("restores today's three texts and location", async () => {
    localStorage.setItem('maganghub.draft', draft(TODAY))
    setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    expect(screen.getByRole('textbox', { name: 'Aktivitas' })).toHaveValue('aku')
    expect(screen.getByRole('textbox', { name: 'Pembelajaran' })).toHaveValue('belajar')
    expect(screen.getByRole('textbox', { name: 'Kendala' })).toHaveValue('kendala')
    near(shown(), { latitude: -6.2, longitude: 106.8 })
  })

  it('ignores a draft from another day', async () => {
    localStorage.setItem('maganghub.draft', draft('2000-01-01'))
    setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    expect(screen.getByRole('textbox', { name: 'Aktivitas' })).toHaveValue('')
    near(shown(), { latitude: -7.308430344545027, longitude: 112.785199930883 })
  })

  it('saves what is typed', async () => {
    setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fireEvent.change(screen.getByRole('textbox', { name: 'Aktivitas' }), { target: { value: 'ketik' } })
    await waitFor(() => expect(JSON.parse(localStorage.getItem('maganghub.draft')!)).toMatchObject({ date: TODAY, v: { activity_log: 'ketik' } }))
  })
})

describe('MagangHubCard Kosongkan', () => {
  beforeEach(() => toast.dismiss())
  const draft = JSON.stringify({ date: TODAY, v: { activity_log: 'aku', lesson_learned: 'b', obstacles: 'c' }, point: { lat: -6.2, lng: 106.8 } })

  it('is disabled when the form is already empty', async () => {
    setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    expect(screen.getByRole('button', { name: 'Kosongkan' })).toBeDisabled()
  })

  it('clears the three texts and the location, and Batalkan brings them back', async () => {
    localStorage.setItem('maganghub.draft', draft)
    setup()
    render(<><MagangHubCard /><Toaster /></>)
    await screen.findByLabelText('Tanggal')
    fireEvent.click(screen.getByRole('button', { name: 'Kosongkan' }))
    expect(screen.getByRole('textbox', { name: 'Aktivitas' })).toHaveValue('')
    expect(screen.getByRole('textbox', { name: 'Kendala' })).toHaveValue('')
    near(shown(), { latitude: -7.308430344545027, longitude: 112.785199930883 })
    await waitFor(() => expect(localStorage.getItem('maganghub.draft')).toBeNull())
    fireEvent.click(await screen.findByRole('button', { name: 'Batalkan' }))
    expect(screen.getByRole('textbox', { name: 'Aktivitas' })).toHaveValue('aku')
    near(shown(), { latitude: -6.2, longitude: 106.8 })
  })

  it('the undo toast stays for 10 s, not the default 4.5 s', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      localStorage.setItem('maganghub.draft', draft)
      setup()
      render(<><MagangHubCard /><Toaster /></>)
      await screen.findByLabelText('Tanggal')
      fireEvent.click(screen.getByRole('button', { name: 'Kosongkan' }))
      await screen.findByRole('button', { name: 'Batalkan' })
      await act(async () => { vi.advanceTimersByTime(6000) })
      expect(screen.getByRole('button', { name: 'Batalkan' })).toBeInTheDocument()
    } finally { vi.useRealTimers() }
  })
})

describe('MagangHubCard Keluar (account menu)', () => {
  it('empties the form and leaves no draft behind, but keeps the Generate settings', async () => {
    localStorage.setItem('generate.settings', JSON.stringify({ repos: [{ url: 'https://gitlab.com/o/r', token: 'T' }], deepseekKey: 'K' }))
    localStorage.setItem('maganghub.draft', JSON.stringify({ date: TODAY, v: { activity_log: 'rahasia', lesson_learned: 'b', obstacles: 'c' }, point: { lat: -6.2, lng: 106.8 } }))
    setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    expect(screen.getByRole('textbox', { name: 'Aktivitas' })).toHaveValue('rahasia')
    act(() => signOutMh())
    await waitFor(() => expect(screen.queryByDisplayValue('rahasia')).toBeNull())
    await waitFor(() => expect(localStorage.getItem('maganghub.draft')).toBeNull())
    expect(JSON.parse(localStorage.getItem('generate.settings')!).deepseekKey).toBe('K')
  })
})

const AUTH = { email: 'a@b.c', pin: '012345', user: { userId: 'MH1', nama: 'Ayu', mentorId: 'MNT1' } }
const lbRows = (rows: unknown[]) => ({ status: 'success', data: { dailyActivities: rows } })
const lbCalls = () => vi.mocked(fetch).mock.calls.filter(([u]) => u === LB_URL).map(([, i]) => JSON.parse(String((i as RequestInit).body)))

describe('MagangHubCard logbook', () => {
  it('not connected: a Hubungkan line, and no logbook call', async () => {
    setup()
    render(<MagangHubCard />)
    expect(await screen.findByText('Logbook belum terhubung')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hubungkan' })).toBeInTheDocument()
    expect(lbCalls()).toEqual([])
  })

  it('Hubungkan saves the login and checks today', async () => {
    setup({ lb: (r) => (r.action === 'login' ? { status: 'success', user: AUTH.user } : lbRows([])) })
    render(<MagangHubCard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Hubungkan' }))
    expect(await screen.findByRole('dialog', { name: 'Hubungkan Logbook' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.c' } })
    fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '012345' } })
    fireEvent.click(screen.getByRole('button', { name: /Hubungkan Logbook|Memeriksa/ }))
    expect(await screen.findByText('Juga dikirim ke Logbook · Ayu')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('logbook.auth')!)).toEqual(AUTH)
    expect(lbCalls().map((r) => r.action)).toEqual(['login', 'getData'])
  })

  it('a failed login shows the message and saves nothing', async () => {
    setup({ lb: () => ({ status: 'error', message: 'PIN salah' }) })
    render(<MagangHubCard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Hubungkan' }))
    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'a@b.c' } })
    fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '111111' } })
    fireEvent.click(screen.getByRole('button', { name: /Hubungkan Logbook|Memeriksa/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('PIN salah')
    expect(localStorage.getItem('logbook.auth')).toBeNull()
  })

  it('a row for today already: Logbook terisi', async () => {
    localStorage.setItem('logbook.auth', JSON.stringify(AUTH))
    const todayText = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
    setup({ lb: () => lbRows([{ No: '1', Date: todayText }]) })
    render(<MagangHubCard />)
    expect(await screen.findByText('Logbook terisi')).toBeInTheDocument()
  })

  it('a changed PIN shows the message and Hubungkan ulang', async () => {
    localStorage.setItem('logbook.auth', JSON.stringify(AUTH))
    setup({ lb: () => ({ status: 'error', message: 'PIN salah' }) })
    render(<MagangHubCard />)
    expect(await screen.findByText(/Belum bisa memastikan logbook hari ini/)).toHaveTextContent('PIN salah')
    expect(screen.getByRole('button', { name: 'Cek lagi' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hubungkan ulang' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Keluar/ })).toBeNull()
  })

  it('Keluar dari Logbook (account menu) forgets only the logbook', async () => {
    localStorage.setItem('logbook.auth', JSON.stringify(AUTH))
    setup({ lb: () => lbRows([]) })
    render(<MagangHubCard />)
    await screen.findByText(/Logbook/)
    act(() => clearLbAuth())
    expect(await screen.findByRole('button', { name: 'Hubungkan' })).toBeInTheDocument()
    expect(localStorage.getItem('logbook.auth')).toBeNull()
    expect(localStorage.getItem('maganghub.token')).toBe('mh-tok')
  })

  it('reports the logbook state up', async () => {
    localStorage.setItem('logbook.auth', JSON.stringify(AUTH))
    setup({ lb: () => lbRows([]) })
    const onLogbook = vi.fn()
    render(<MagangHubCard onLogbook={onLogbook} />)
    expect(onLogbook).toHaveBeenCalledWith({ connected: true, sent: false, error: false, checking: true }) // the page waits for this
    await waitFor(() => expect(onLogbook).toHaveBeenLastCalledWith({ connected: true, sent: false, error: false, checking: false }))
  })
})

describe('MagangHubCard logbook send', () => {
  const saves = () => lbCalls().filter((r) => r.action === 'saveDailyActivity')
  const lbOpen = (r: any) => (r.action === 'getData' ? lbRows([]) : { status: 'success' })
  beforeEach(() => localStorage.setItem('logbook.auth', JSON.stringify(AUTH)))
  const kirimBoth = async () => {
    await screen.findByText('Juga dikirim ke Logbook · Ayu')
    fill()
    fireEvent.click(await screen.findByRole('button', { name: 'Kirim log' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Kirim ke MagangHub dan Logbook' }))
  }

  it('one click sends both: the dialog says so, the logbook gets the Aktivitas', async () => {
    localStorage.setItem('generate.settings', JSON.stringify({ repos: [{ url: 'https://gitlab.com/o/r', token: 'T' }] }))
    const s = setup({ lb: lbOpen })
    render(<><MagangHubCard /><Toaster /></>)
    await screen.findByText('Juga dikirim ke Logbook · Ayu')
    fill()
    fireEvent.click(await screen.findByRole('button', { name: 'Kirim log' }))
    expect(await screen.findByRole('region', { name: 'Periksa sebelum kirim' })).toHaveTextContent('Aktivitas, 08:00 sampai 17:00')
    fireEvent.click(screen.getByRole('button', { name: 'Kirim ke MagangHub dan Logbook' }))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Periksa sebelum kirim' })).toBeNull())
    expect(sends(s)).toHaveLength(1)
    expect(saves()).toHaveLength(1)
    expect(saves()[0].data).toMatchObject({ activities: L, evidence: 'https://gitlab.com/o/r' })
    expect(await screen.findByText('Log terkirim ke MagangHub dan Logbook')).toBeInTheDocument()
  })

  it('a row that appeared meanwhile is not saved again; MagangHub still goes', async () => {
    let has = false
    const s = setup({ lb: (r) => (r.action === 'getData' ? lbRows(has ? [{ No: '1', Date: lbDate(TODAY) }] : []) : { status: 'success' }) })
    render(<MagangHubCard />)
    await screen.findByText('Juga dikirim ke Logbook · Ayu')
    fill()
    fireEvent.click(await screen.findByRole('button', { name: 'Kirim log' }))
    has = true
    fireEvent.click(await screen.findByRole('button', { name: 'Kirim ke MagangHub dan Logbook' }))
    await waitFor(() => expect(sends(s)).toHaveLength(1))
    expect(saves()).toEqual([])
  })

  it('MagangHub ok, logbook fails: retry the logbook alone from the Terkirim view', async () => {
    const rows: unknown[] = []
    let saveOk = false
    const s = setup({
      rows,
      answer: (m) => { if (m.type !== 'send') return { ok: true, token: 'x' }; rows.push({ date: TODAY, created_at: `${TODAY}T16:42:00`, activity_log: 'TEKS' }); return { ok: true, status: 201 } },
      lb: (r) => (r.action === 'getData' ? lbRows([]) : saveOk ? { status: 'success' } : { status: 'error', message: 'Gagal' }),
    })
    render(<MagangHubCard />)
    await kirimBoth()
    expect(await screen.findByText('Terkirim 16:42')).toBeInTheDocument()
    expect(screen.getByText('Logbook belum diisi')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Gagal')
    saveOk = true
    fireEvent.click(screen.getByRole('button', { name: 'Kirim ke Logbook' }))
    expect(await screen.findByText('Logbook terisi')).toBeInTheDocument()
    expect(saves()).toHaveLength(2)
    expect(saves()[1].data.activities).toBe('TEKS')
    expect(sends(s)).toHaveLength(1)
  })

  it('MagangHub fails, logbook ok: the next click only sends MagangHub', async () => {
    setup({ answer: (m) => (m.type === 'send' ? { error: 'http', status: 422, message: 'x' } : { ok: true, token: 'x' }), lb: lbOpen })
    render(<MagangHubCard />)
    await kirimBoth()
    expect(await screen.findByRole('alert')).toHaveTextContent('MagangHub menolak (HTTP 422): x')
    expect(screen.getByText('MagangHub belum menerima log. Belum ada log hari ini di MagangHub, jadi aman dikirim ulang.')).toBeInTheDocument()
    expect(screen.getByText('Logbook: sudah terisi')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Kirim ulang ke MagangHub' })).toBeInTheDocument()
  })

  it('MagangHub sent before the page opened: Kirim ke Logbook alone, no dialog', async () => {
    setup({ rows: [{ date: TODAY, created_at: `${TODAY}T08:01:00`, activity_log: 'TEKS' }], lb: lbOpen })
    render(<MagangHubCard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Kirim ke Logbook' }))
    expect(await screen.findByText('Logbook terisi')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Periksa sebelum kirim' })).toBeNull()
    expect(saves()[0].data.activities).toBe('TEKS')
  })

  it('while the logbook still saves, the dialog says MagangHub is already sent', async () => {
    let release!: () => void
    setup({ lb: (r) => (r.action === 'getData' ? lbRows([]) : new Promise((res) => { release = () => res({ status: 'success' }) })) })
    render(<MagangHubCard />)
    await kirimBoth()
    expect(await screen.findByText('MagangHub: Terkirim')).toBeInTheDocument()
    expect(screen.getByText('Logbook: Mengirim…')).toBeInTheDocument()
    release()
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Periksa sebelum kirim' })).toBeNull())
  })

  it('a changed PIN can be fixed from the Terkirim view', async () => {
    setup({
      rows: [{ date: TODAY, created_at: `${TODAY}T08:01:00`, activity_log: 'TEKS' }],
      lb: (r) => (r.pin !== '654321' ? { status: 'error', message: 'PIN salah' } : r.action === 'login' ? { status: 'success', user: AUTH.user } : lbRows([])),
    })
    render(<MagangHubCard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Hubungkan ulang' }))
    expect(screen.getByLabelText('Email')).toHaveValue('a@b.c')
    fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '654321' } })
    fireEvent.click(screen.getByRole('button', { name: /Hubungkan Logbook|Memeriksa/ }))
    expect(await screen.findByRole('button', { name: 'Kirim ke Logbook' })).toBeEnabled()
    expect(JSON.parse(localStorage.getItem('logbook.auth')!).pin).toBe('654321')
  })

  it('a PIN that stops working at send time offers Hubungkan ulang', async () => {
    let pinOk = true
    setup({ rows: [{ date: TODAY, created_at: `${TODAY}T08:01:00`, activity_log: 'TEKS' }], lb: () => (pinOk ? lbRows([]) : { status: 'error', message: 'PIN salah' }) })
    render(<MagangHubCard />)
    const btn = await screen.findByRole('button', { name: 'Kirim ke Logbook' })
    pinOk = false
    fireEvent.click(btn)
    expect(await screen.findByRole('alert')).toHaveTextContent('PIN salah')
    expect(screen.getByRole('button', { name: 'Hubungkan ulang' })).toBeInTheDocument()
  })

  it('not connected: the dialog and the send stay exactly as before', async () => {
    localStorage.removeItem('logbook.auth')
    const s = setup()
    render(<MagangHubCard />)
    await screen.findByLabelText('Tanggal')
    fill(); await kirim()
    await waitFor(() => expect(sends(s)).toHaveLength(1))
    expect(lbCalls()).toEqual([])
  })
})

describe('MagangHubCard day', () => {
  afterEach(() => vi.useRealTimers())
  it('keeps the day it was opened for: a re-render after midnight never moves yesterday\'s form to today', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-14T16:59:00Z')) // 23.59 WIB
    setup()
    const { rerender } = render(<MagangHubCard />)
    expect(await screen.findByLabelText('Tanggal')).toHaveValue('14 Des 2026')
    vi.setSystemTime(new Date('2026-12-14T17:01:00Z')) // 00.01 WIB, the page has not swapped the card yet
    rerender(<MagangHubCard />)
    expect(screen.getByLabelText('Tanggal')).toHaveValue('14 Des 2026')
  })
})
