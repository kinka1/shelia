import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '@/App'
import { SessionProvider } from '@/features/session/SessionProvider'
import { saveSession } from '@/lib/shelia'
import { stubExt } from '@/test/ext'

const INVITE = 'https://t.me/+abc'
const json = (b: unknown) => new Response(JSON.stringify(b))
function stubFetch(lb: (body: any) => unknown = () => ({ status: 'success', user: { userId: 'u', nama: 'Ayu', mentorId: 'm' } })) {
  vi.stubGlobal('fetch', vi.fn(async (u: string, i?: RequestInit) => {
    if (String(u) === '/remind-api/me') return json({ name: 'Ayu', shelia: true, maganghub: true, admin: false, holiday: false, invite: INVITE })
    if (String(u).startsWith('https://script.google.com')) return json(lb(JSON.parse(String(i!.body))))
    return json({ data: [] })
  }))
}
const ui = () => render(<MemoryRouter initialEntries={['/siapkan']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
const list = () => screen.getByRole('list', { name: 'Langkah siapkan' })
const row = (name: RegExp) => within(list()).getByRole('button', { name })

describe('Siapkan Phoenix', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('setup.state', JSON.stringify({ at: { shelia: Date.parse('2026-12-14T09:02:00+07:00') } }))
    saveSession('t', { full_name: 'Ayu' })
    stubExt(() => null)
    stubFetch()
  })
  afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

  it('shows the heading, the required count and six steps with kind and state; done rows show proof', async () => {
    ui()
    expect(await screen.findByRole('heading', { level: 1, name: 'Siapkan Phoenix' })).toBeInTheDocument()
    expect(screen.getByText('1 dari 3 wajib')).toBeInTheDocument()
    expect(within(list()).getAllByRole('button').map((b) => b.querySelector('[data-label]')?.textContent)).toEqual([
      'Masuk ke Shelia', 'Ekstensi Chrome', 'MagangHub', 'Channel Telegram', 'Generate dari commit', 'Logbook',
    ])
    expect(row(/Masuk ke Shelia/)).toHaveTextContent('09.02 · Ayu')
    expect(row(/Ekstensi Chrome/)).toHaveTextContent('Wajib')
  })

  it('a row click opens its step and focuses its heading', async () => {
    ui()
    fireEvent.click(await screen.findByRole('button', { name: /Channel Telegram/ }))
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Channel Telegram' }))
  })

  it('Telegram: open the channel, come back, answer Ya, sudah: the step is done', async () => {
    ui()
    fireEvent.click(await screen.findByRole('button', { name: /Channel Telegram/ }))
    const open = await screen.findByRole('link', { name: 'Buka di Telegram' })
    expect(open).toHaveAttribute('href', INVITE)
    fireEvent.click(open)
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    fireEvent.click(await screen.findByRole('button', { name: 'Ya, sudah' }))
    await waitFor(() => expect(row(/Channel Telegram/)).toHaveTextContent('Sudah gabung'))
    expect(JSON.parse(localStorage.getItem('setup.state')!).telegram).toBe('yes')
  })

  it('Logbook: connect with the shared form, or mark it as not used', async () => {
    ui()
    fireEvent.click(await screen.findByRole('button', { name: /Logbook/ }))
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.c' } })
    fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '012345' } })
    await waitFor(() => expect(row(/Logbook/)).toHaveTextContent('Terhubung'))
    expect(localStorage.getItem('logbook.auth')).not.toBeNull()
    expect(row(/Logbook/)).toHaveAttribute('data-tick') // a step that turns done pops its dot once
    expect(row(/Masuk ke Shelia/)).not.toHaveAttribute('data-tick') // done on load: still
  })

  it('Saya tidak pakai Logbook marks the step as not used', async () => {
    ui()
    fireEvent.click(await screen.findByRole('button', { name: /Logbook/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Saya tidak pakai Logbook' }))
    await waitFor(() => expect(row(/Logbook/)).toHaveTextContent('Tidak dipakai'))
  })

  it('Generate step: the settings form, and Lewati marks it skipped', async () => {
    ui()
    fireEvent.click(await screen.findByRole('button', { name: /Generate dari commit/ }))
    expect(screen.getByLabelText(/API key DeepSeek/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Lewati' }))
    await waitFor(() => expect(row(/Generate dari commit/)).toHaveTextContent('Dilewati'))
  })

  it('the required steps done: a banner with Buka Hari ini', async () => {
    localStorage.setItem('maganghub.token', `${btoa('{}')}.${btoa(JSON.stringify({ exp: 4102444800 }))}.s`)
    stubExt((m) => (m.type === 'hello' ? { ok: true, version: '1.2.7' } : null))
    ui()
    expect(await screen.findByText('Yang wajib sudah lengkap')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Buka Hari ini' })).toHaveAttribute('href', '/')
  })

  it('the rail shows Siapkan Phoenix with the open count above Hari ini', async () => {
    ui()
    const nav = await screen.findByRole('navigation', { name: 'Menu utama' })
    const links = within(nav).getAllByRole('link')
    expect(links[0]).toHaveTextContent('Siapkan Phoenix')
    expect(links[0]).toHaveTextContent('5')
    expect(links[1]).toHaveTextContent('Hari ini')
  })
})

describe('Siapkan: extension and MagangHub', () => {
  const realMatchMedia = window.matchMedia
  const JWT = `${btoa('{}')}.${btoa(JSON.stringify({ exp: 4102444800 }))}.s`
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('setup.state', '{}'); saveSession('t', { full_name: 'Ayu' }); stubFetch() })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); localStorage.clear(); sessionStorage.clear(); window.matchMedia = realMatchMedia })

  it('the extension step shows the install cards, the notes and the waiting detector; the download marks the resume', async () => {
    stubExt(() => null)
    ui()
    expect(await screen.findByRole('heading', { level: 2, name: 'Ekstensi Chrome' })).toBeInTheDocument()
    for (const t of ['Unduh dan ekstrak', 'Buka halaman ekstensi', 'Developer mode lalu Load unpacked', 'Menunggu ekstensi terpasang',
      'Simpan foldernya, jangan dihapus.', 'Developer mode harus tetap menyala.']) expect(screen.getByText(t)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: /Unduh ekstensi/ }))
    expect(sessionStorage.getItem('setup.resume')).toBe('ext')
  })

  it('after a reload with setup.resume=ext the step shows Terdeteksi and asks for the token once', async () => {
    sessionStorage.setItem('setup.resume', 'ext')
    const send = stubExt((m) => (m.type === 'hello' ? { ok: true, version: '1.2.7' } : m.type === 'token' ? { ok: true, token: JWT } : null))
    ui()
    const found = await screen.findByText('Terdeteksi')
    expect(found.closest('[data-panel]')).not.toHaveAttribute('hidden') // the user sees it
    await waitFor(() => expect(row(/MagangHub/)).toHaveTextContent(/Berlaku sampai/))
    const tokens = send.mock.calls.filter(([, m]) => m.type === 'token')
    expect(tokens.map(([, m]) => m.interactive)).toEqual([false])
    expect(sessionStorage.getItem('setup.resume')).toBeNull()
  })

  it('while the token is being asked, the extension step stays in view and no second request can start', async () => {
    sessionStorage.setItem('setup.resume', 'ext')
    let reply: (r: unknown) => void = () => {}
    stubExt((m) => (m.type === 'hello' ? { ok: true, version: '1.2.7' } : m.type === 'token' ? new Promise((r) => { reply = r }) : null))
    ui()
    const found = await screen.findByText('Terdeteksi')
    await new Promise((r) => setTimeout(r, 300))
    expect(found.closest('[data-panel]')).not.toHaveAttribute('hidden')
    expect(screen.queryByRole('button', { name: 'Hubungkan MagangHub' })).toBeNull()
    reply({ ok: true, token: JWT })
    await waitFor(() => expect(row(/MagangHub/)).toHaveTextContent(/Berlaku sampai/))
  })

  it('found, but no MagangHub session: the step asks MagangHub once more, with its login', async () => {
    sessionStorage.setItem('setup.resume', 'ext')
    const send = stubExt((m) => (m.type === 'hello' ? { ok: true, version: '1.2.7' } : m.type === 'token' ? (m.interactive ? { ok: true, token: JWT } : { error: 'login' }) : null))
    ui()
    await waitFor(() => expect(row(/MagangHub/)).toHaveTextContent(/Berlaku sampai/))
    expect(send.mock.calls.filter(([, m]) => m.type === 'token').map(([, m]) => m.interactive)).toEqual([false, true])
  })

  it('on a phone: Pasang dari Chrome di laptop, and both steps say Di laptop', async () => {
    window.matchMedia = ((q: string) => ({ matches: q === '(max-width: 767px)', addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
    stubExt(() => null)
    ui()
    fireEvent.click(await screen.findByRole('button', { name: /Ekstensi Chrome/ }))
    expect(screen.getByText('Pasang dari Chrome di laptop.')).toBeInTheDocument()
    expect(row(/Ekstensi Chrome/)).toHaveTextContent('Di laptop')
    expect(row(/MagangHub/)).toHaveTextContent('Di laptop')
  })
})
