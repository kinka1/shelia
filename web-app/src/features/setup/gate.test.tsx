import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '@/App'
import { SessionProvider } from '@/features/session/SessionProvider'
import { saveSession } from '@/lib/shelia'
import { stubExt } from '@/test/ext'

const ui = (path = '/') => render(<MemoryRouter initialEntries={[path]}><SessionProvider><App /></SessionProvider></MemoryRouter>)
const answer = (status: number, body: object, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers })

describe('the first-run gate and the login page', () => {
  beforeEach(() => { localStorage.clear(); stubExt(() => null) })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); localStorage.clear() })

  it('no session and no setup.done: every page goes to /masuk, without the rail', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer(200, {})))
    ui('/riwayat')
    expect(await screen.findByRole('heading', { level: 1, name: 'Selamat datang di Phoenix' })).toBeInTheDocument()
    expect(screen.getByText('Langkah 1 dari 3 yang wajib')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Menu utama' })).toBeNull()
    expect(screen.getByLabelText('NIK')).toHaveAttribute('inputmode', 'numeric')
    expect(screen.getByLabelText('NIK')).toHaveAttribute('autocomplete', 'username')
    expect(screen.getByText(/Password hanya dipakai untuk masuk/)).toBeInTheDocument()
  })

  it('setup.done keeps the gate closed when a required step breaks later', async () => {
    localStorage.setItem('setup.state', JSON.stringify({ done: true }))
    vi.stubGlobal('fetch', vi.fn(async () => answer(200, { data: [] })))
    ui('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'Hari ini' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Selamat datang di Phoenix' })).toBeNull()
  })

  it('empty fields show an error under each field', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer(200, {})))
    ui('/masuk')
    fireEvent.click(await screen.findByRole('button', { name: 'Masuk dan lanjutkan' }))
    expect(screen.getByLabelText('NIK')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Isi NIK.')).toBeInTheDocument()
    expect(screen.getByText('Isi password.')).toBeInTheDocument()
  })

  it('a wrong password says so under the password', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer(401, { status: 'error', message: 'Unauthorized' })))
    ui('/masuk')
    fireEvent.change(await screen.findByLabelText('NIK'), { target: { value: '123' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Masuk dan lanjutkan' }))
    expect(await screen.findByText('NIK atau password salah.')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true')
  })

  it('too many tries: the button counts down from Retry-After', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer(429, { status: 'error', message: 'Too many' }, { 'Retry-After': '42' })))
    ui('/masuk')
    fireEvent.change(await screen.findByLabelText('NIK'), { target: { value: '123' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Masuk dan lanjutkan' }))
    expect(await screen.findByRole('button', { name: 'Coba lagi dalam 42 dtk' })).toBeDisabled()
    expect(await screen.findByRole('button', { name: 'Coba lagi dalam 41 dtk' }, { timeout: 2500 })).toBeDisabled()
  })

  it('the NIK from the last login is filled in again', async () => {
    localStorage.setItem('shelia.lastNik', '2024110012')
    vi.stubGlobal('fetch', vi.fn(async () => answer(200, {})))
    ui('/masuk')
    expect(await screen.findByLabelText('NIK')).toHaveValue('2024110012')
  })

  it('after login with required steps open: /siapkan; the NIK is remembered', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u: string) => String(u).endsWith('/auth/login')
      ? answer(200, { data: { token: 't', employee: { full_name: 'Ayu', nik: '2024110012' } } }) : answer(200, { data: [] })))
    ui('/masuk')
    fireEvent.change(await screen.findByLabelText('NIK'), { target: { value: '2024110012' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Masuk dan lanjutkan' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Siapkan Phoenix' })).toBeInTheDocument()
    expect(localStorage.getItem('shelia.lastNik')).toBe('2024110012')
  })

  it('Lewati stores the Shelia skip and opens /siapkan', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer(200, { data: [] })))
    ui('/masuk')
    fireEvent.click(await screen.findByRole('button', { name: 'Lewati, saya hanya pakai MagangHub' }))
    await waitFor(() => expect(JSON.parse(localStorage.getItem('setup.state')!).skips).toEqual({ shelia: true }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Siapkan Phoenix' })).toBeInTheDocument()
  })

  it('a logged-in user who opens /masuk goes on', async () => {
    saveSession('t', { full_name: 'Ayu' })
    localStorage.setItem('setup.state', JSON.stringify({ done: true }))
    vi.stubGlobal('fetch', vi.fn(async () => answer(200, { data: [] })))
    ui('/masuk')
    expect(await screen.findByRole('heading', { level: 1, name: 'Hari ini' })).toBeInTheDocument()
  })
})

describe('Hari ini before setup is done', () => {
  const realMatchMedia = window.matchMedia
  const today = { data: { next_action: 'check_in', status: 'not_checked_in', sessions: [] } }
  beforeEach(() => {
    localStorage.clear(); localStorage.setItem('setup.state', '{}')
    saveSession('t', { full_name: 'Ayu' }); stubExt(() => null)
    vi.stubGlobal('fetch', vi.fn(async (u: string) => answer(200, String(u).includes('/user/today') ? today : { data: [] })))
  })
  afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); window.matchMedia = realMatchMedia })

  it('the log panel points to Siapkan while the extension step is open; the timeline stays', async () => {
    ui('/')
    fireEvent.click(await screen.findByRole('button', { name: /^Log harian/ }))
    const card = await screen.findByText('Siapkan Phoenix dulu')
    expect(card.closest('[data-panel]')).toHaveAttribute('data-panel', 'log')
    expect(within(card.closest('[data-panel]') as HTMLElement).getByRole('link', { name: 'Lanjutkan' })).toHaveAttribute('href', '/siapkan')
    expect(screen.getByRole('list', { name: 'Tugas hari ini' })).toBeInTheDocument()
  })

  it('on a phone the setup card does not replace the Shelia panel', async () => {
    window.matchMedia = ((q: string) => ({ matches: q === '(max-width: 767px)', addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
    ui('/')
    expect(await screen.findByRole('heading', { name: 'Absen masuk' })).toBeVisible()
    expect(screen.queryByText('Siapkan Phoenix dulu')).toBeNull()
  })

  it('with setup.done there is no card', async () => {
    localStorage.setItem('setup.state', JSON.stringify({ done: true }))
    ui('/')
    fireEvent.click(await screen.findByRole('button', { name: /^Log harian/ }))
    await screen.findByRole('heading', { name: 'Log harian' })
    expect(screen.queryByText('Siapkan Phoenix dulu')).toBeNull()
  })
})

describe('existing users after the deploy (no setup.state yet)', () => {
  beforeEach(() => { localStorage.clear(); stubExt((m) => (m.type === 'hello' ? { ok: true, version: '1.2.7' } : { error: 'login' })) })
  afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

  it('a set-up user with an expired MagangHub token gets no setup card and no /masuk', async () => {
    saveSession('t', { full_name: 'Ayu' })
    localStorage.setItem('maganghub.token', `${btoa('{}')}.${btoa(JSON.stringify({ exp: 1 }))}.s`)
    vi.stubGlobal('fetch', vi.fn(async () => answer(200, { data: [] })))
    ui('/')
    fireEvent.click(await screen.findByRole('button', { name: /^Log harian/ }))
    await screen.findByRole('heading', { name: 'Log harian' })
    expect(screen.queryByText('Siapkan Phoenix dulu')).toBeNull()
    expect(JSON.parse(localStorage.getItem('setup.state')!).done).toBe(true)
  })

  it('a MagangHub-only user is not sent to /masuk', async () => {
    localStorage.setItem('maganghub.token', `${btoa('{}')}.${btoa(JSON.stringify({ exp: 4102444800 }))}.s`)
    vi.stubGlobal('fetch', vi.fn(async () => answer(200, { data: [] })))
    ui('/riwayat')
    expect(await screen.findByRole('heading', { level: 1, name: 'Riwayat' })).toBeInTheDocument()
  })
})
