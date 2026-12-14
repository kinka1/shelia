import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { toast } from 'sonner'
import App from '@/App'
import { SessionProvider } from '@/features/session/SessionProvider'
import { saveSession } from '@/lib/shelia'
import { stubExt } from '@/test/ext'

const JWT = `${btoa('{}')}.${btoa(JSON.stringify({ exp: 4102444800 }))}.s`
const LB = JSON.stringify({ email: 'a@b.c', pin: '012345', user: { userId: 'u', nama: 'Ayu', mentorId: 'm' } })
const GEN = JSON.stringify({ repos: [{ url: 'https://gitlab.com/g/app', token: 'T' }], deepseekKey: 'K' })
let fetchMock: ReturnType<typeof vi.fn>
const ui = (path = '/koneksi') => render(<MemoryRouter initialEntries={[path]}><SessionProvider><App /></SessionProvider></MemoryRouter>)
const rowOf = (name: string) => screen.getByRole('heading', { level: 2, name }).closest('[data-conn]') as HTMLElement
const menu = (name: string) => fireEvent.pointerDown(within(rowOf(name)).getByRole('button', { name: `Pilihan ${name}` }), { button: 0, ctrlKey: false })

describe('Koneksi', () => {
  beforeEach(() => {
    toast.dismiss() // sonner keeps toasts across tests
    localStorage.clear()
    localStorage.setItem('setup.state', JSON.stringify({ done: true, telegram: 'yes', genCheck: { check: 'ok' } }))
    saveSession('t', { full_name: 'Ayu' })
    localStorage.setItem('maganghub.token', JWT)
    localStorage.setItem('logbook.auth', LB)
    localStorage.setItem('generate.settings', GEN)
    localStorage.setItem('maganghub.draft', JSON.stringify({ date: 'x', v: { activity_log: 'draf' } }))
    stubExt((m) => (m.type === 'hello' ? { ok: true, version: '1.2.7' } : null))
    fetchMock = vi.fn(async (u: string) => new Response(JSON.stringify(String(u) === '/remind-api/me'
      ? { name: 'Ayu', shelia: true, maganghub: true, admin: false, holiday: false, invite: 'https://t.me/+x' } : { data: [] })))
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

  it('six rows in fixed order with a health word, a detail and the healthy count', async () => {
    ui()
    expect(await screen.findByRole('heading', { level: 1, name: 'Koneksi' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent).slice(0, 6)).toEqual(
      ['Masuk ke Shelia', 'Ekstensi Chrome', 'MagangHub', 'Channel Telegram', 'Generate dari commit', 'Logbook'])
    await waitFor(() => expect(screen.getByText('6 dari 6 sehat')).toBeInTheDocument())
    expect(rowOf('MagangHub')).toHaveTextContent('Terhubung')
  })

  it('an expired MagangHub token: Perlu tindakan with a fix, and a header button for it', async () => {
    localStorage.setItem('maganghub.token', `${btoa('{}')}.${btoa(JSON.stringify({ exp: 1 }))}.s`)
    ui()
    await waitFor(() => expect(rowOf('MagangHub')).toHaveTextContent('Perlu tindakan'))
    expect(within(rowOf('MagangHub')).getByRole('button', { name: 'Sambungkan lagi' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Perbaiki MagangHub' })).toHaveAttribute('href', '#conn-mh')
  })

  it('Putuskan MagangHub, then Batalkan: the token and the draft come back, and the reminder hears both', async () => {
    ui()
    await screen.findByText('6 dari 6 sehat')
    menu('MagangHub')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Putuskan' }))
    expect(localStorage.getItem('maganghub.token')).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Batalkan' }))
    await waitFor(() => expect(localStorage.getItem('maganghub.token')).toBe(JWT))
    expect(localStorage.getItem('maganghub.draft')).toContain('draf')
    const puts = fetchMock.mock.calls.filter(([u, i]) => String(u).startsWith('/remind-api/') && (i as RequestInit)?.method === 'PUT').map(([, i]) => (i as RequestInit).body)
    expect(puts).toEqual([JSON.stringify({ maganghub: false }), JSON.stringify({ maganghub: true })])
  })

  it('Putuskan Logbook, then Batalkan restores it', async () => {
    ui()
    await screen.findByText('6 dari 6 sehat')
    menu('Logbook')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Putuskan' }))
    expect(localStorage.getItem('logbook.auth')).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Batalkan' }))
    await waitFor(() => expect(localStorage.getItem('logbook.auth')).toBe(LB))
  })

  it('Generate: Hapus pengaturan can be undone; Shelia: Keluar dari Shelia has no undo', async () => {
    ui()
    await screen.findByText('6 dari 6 sehat')
    menu('Generate dari commit')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Hapus pengaturan' }))
    expect(localStorage.getItem('generate.settings')).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Batalkan' }))
    await waitFor(() => expect(localStorage.getItem('generate.settings')).not.toBeNull())
    menu('Masuk ke Shelia')
    expect(await screen.findByRole('menuitem', { name: 'Keluar dari Shelia' })).toBeInTheDocument()
  })

  it('Keluar dan hapus semua asks once, starts on Batal, and removes everything', async () => {
    ui()
    await screen.findByText('6 dari 6 sehat')
    fireEvent.click(screen.getByRole('button', { name: 'Keluar dan hapus semua' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Akun Shelia, MagangHub dan Logbook Anda tidak berubah')
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Batal' })))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hapus semua dari browser ini' }))
    await waitFor(() => expect(localStorage.getItem('absen.token')).toBeNull())
    for (const k of ['maganghub.token', 'logbook.auth', 'generate.settings', 'shelia.lastNik']) expect(localStorage.getItem(k)).toBeNull()
    expect(JSON.parse(localStorage.getItem('setup.state') ?? '{}').done).toBeUndefined() // the first run starts again
  })

  it('after Keluar dan hapus semua, the next login starts the first run again', async () => {
    localStorage.setItem('shelia.lastNik', '2024110012')
    ui()
    await screen.findByText('6 dari 6 sehat')
    fireEvent.click(screen.getByRole('button', { name: 'Keluar dan hapus semua' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Hapus semua dari browser ini' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Selamat datang di Phoenix' })).toBeInTheDocument()
    expect(screen.getByLabelText('NIK')).toHaveValue('')
    fetchMock.mockImplementation(async (u: string) => new Response(JSON.stringify(String(u).endsWith('/auth/login')
      ? { data: { token: 't2', employee: { full_name: 'Budi' } } } : { data: [] })))
    fireEvent.change(screen.getByLabelText('NIK'), { target: { value: '99' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Masuk dan lanjutkan' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Siapkan Phoenix' })).toBeInTheDocument()
  })

  it('the tab title names the page, and rows that do not apply on this device show no health pill', async () => {
    const real = window.matchMedia
    window.matchMedia = ((q: string) => ({ matches: q === '(max-width: 767px)', addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
    try {
      ui()
      await screen.findByRole('heading', { level: 1, name: 'Koneksi' })
      expect(document.title).toBe('Koneksi · Phoenix')
      expect(rowOf('Ekstensi Chrome')).toHaveTextContent('Di laptop')
      expect(rowOf('Ekstensi Chrome')).not.toHaveTextContent('Belum diatur')
    } finally { window.matchMedia = real }
  })

  it('says where things are stored', async () => {
    ui()
    expect(await screen.findByRole('heading', { name: 'Disimpan di mana?' })).toBeInTheDocument()
    expect(screen.getByText(/Tidak dienkripsi. Pakai Phoenix di laptop sendiri./)).toBeInTheDocument()
  })

  it('the account menu links to Koneksi; the avatar has a dot while a connection needs action', async () => {
    localStorage.setItem('maganghub.token', `${btoa('{}')}.${btoa(JSON.stringify({ exp: 1 }))}.s`)
    ui('/log-api')
    expect(await screen.findByText('Ada koneksi yang perlu tindakan')).toBeInTheDocument()
    fireEvent.pointerDown(screen.getByRole('button', { name: /Menu akun/ }), { button: 0, ctrlKey: false })
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Koneksi' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Koneksi' })).toBeInTheDocument()
  })
})
