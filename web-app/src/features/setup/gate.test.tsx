import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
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
