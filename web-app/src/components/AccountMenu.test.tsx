import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '@/App'
import { SessionProvider } from '@/features/session/SessionProvider'
import { saveSession } from '@/lib/shelia'
import { stubExt } from '@/test/ext'

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '')
const JWT = `${b64({ alg: 'HS256' })}.${b64({ exp: 4102444800 })}.sig`
const LB = JSON.stringify({ email: 'a@b.c', pin: '123456', user: { userId: 'u', nama: 'Budi', mentorId: 'm' } })

function stubFetch() {
  const f = vi.fn(async (u: string, init?: RequestInit) => {
    if (String(u) === '/remind-api/me') return new Response(JSON.stringify({ name: 'Budi', shelia: true, maganghub: true, admin: false, holiday: false, invite: null }))
    if (init?.method === 'PUT') return new Response(null, { status: 204 })
    return new Response(JSON.stringify({ data: [], total: 0 }))
  })
  vi.stubGlobal('fetch', f)
  return f
}
const ui = (path = '/log-api') => render(<MemoryRouter initialEntries={[path]}><SessionProvider><App /></SessionProvider></MemoryRouter>)
async function openMenu() {
  fireEvent.pointerDown(await screen.findByRole('button', { name: 'Menu akun' }), { button: 0, ctrlKey: false, pointerType: 'mouse' })
  return screen.findByRole('menu')
}

describe('AccountMenu', () => {
  afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

  it('lists Shelia, MagangHub and Logbook with their state in words', async () => {
    saveSession('t', { full_name: 'Budi' })
    localStorage.setItem('maganghub.token', JWT)
    stubFetch(); stubExt(() => null)
    ui()
    const menu = await openMenu()
    expect(within(menu).getByText('Shelia').closest('[data-row]')).toHaveTextContent('Terhubung')
    expect(within(menu).getByText('MagangHub').closest('[data-row]')).toHaveTextContent('Terhubung')
    expect(within(menu).getByText('Logbook').closest('[data-row]')).toHaveTextContent('Belum terhubung')
    expect(within(menu).getByRole('menuitem', { name: 'Keluar dari Shelia' })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: 'Keluar dari MagangHub' })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: 'Hubungkan Logbook' })).toBeInTheDocument()
  })

  it('Keluar dari MagangHub removes only the MagangHub token and draft and tells the reminder', async () => {
    localStorage.setItem('maganghub.token', JWT)
    localStorage.setItem('maganghub.draft', '{}')
    localStorage.setItem('generate.settings', '{"repos":[]}')
    localStorage.setItem('logbook.auth', LB)
    const f = stubFetch(); stubExt(() => null)
    ui()
    fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Keluar dari MagangHub' }))
    expect(localStorage.getItem('maganghub.token')).toBeNull()
    expect(localStorage.getItem('maganghub.draft')).toBeNull()
    expect(localStorage.getItem('generate.settings')).not.toBeNull()
    expect(localStorage.getItem('logbook.auth')).not.toBeNull()
    await waitFor(() => expect(f.mock.calls.some(([u, i]) => String(u).startsWith('/remind-api/') && (i as RequestInit)?.method === 'PUT')).toBe(true))
    expect(await screen.findByText('Keluar dari MagangHub')).toBeInTheDocument() // the toast
  })

  it('Keluar dari Logbook clears only logbook.auth', async () => {
    localStorage.setItem('maganghub.token', JWT)
    localStorage.setItem('logbook.auth', LB)
    stubFetch(); stubExt(() => null)
    ui()
    fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Keluar dari Logbook' }))
    expect(localStorage.getItem('logbook.auth')).toBeNull()
    expect(localStorage.getItem('maganghub.token')).toBe(JWT)
  })

  it('Keluar dari Shelia logs out of Shelia only', async () => {
    saveSession('t', { full_name: 'Budi' })
    localStorage.setItem('maganghub.token', JWT)
    stubFetch(); stubExt(() => null)
    ui()
    fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Keluar dari Shelia' }))
    await waitFor(() => expect(localStorage.getItem('absen.token')).toBeNull())
    expect(localStorage.getItem('maganghub.token')).toBe(JWT)
  })

  it('Hubungkan Logbook opens Hari ini on the log panel', async () => {
    localStorage.setItem('maganghub.token', JWT)
    stubFetch(); stubExt(() => null)
    ui('/log-api')
    fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Hubungkan Logbook' }))
    expect(await screen.findByRole('heading', { level: 1, name: /Hari ini|Status absen hari ini/ })).toBeInTheDocument()
  })

  it('Hubungkan Logbook while already on Hari ini opens the log panel too', async () => {
    saveSession('t', { full_name: 'Budi' })
    localStorage.setItem('maganghub.token', JWT)
    vi.stubGlobal('fetch', vi.fn(async (u: string) => new Response(JSON.stringify(String(u).includes('/user/today') ? { data: { next_action: 'check_in', status: 'not_checked_in', sessions: [] } } : { data: [], total: 0 }))))
    stubExt((m) => (m.type === 'hello' ? { ok: true, version: '1.2.7' } : null))
    ui('/')
    await screen.findByRole('heading', { name: 'Absen masuk' })
    fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Hubungkan Logbook' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Log harian' })).toBeVisible())
  })

  it('Tema is a radio group Sistem, Terang, Gelap', async () => {
    saveSession('t', { full_name: 'Budi' })
    stubFetch(); stubExt(() => null)
    ui()
    const menu = await openMenu()
    expect(within(menu).getAllByRole('menuitemradio').map((r) => r.textContent)).toEqual(['Sistem', 'Terang', 'Gelap'])
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: 'Gelap' }))
    expect(document.documentElement).toHaveClass('dark')
    document.documentElement.classList.remove('dark')
  })

  it('is there for a MagangHub-only user', async () => {
    localStorage.setItem('maganghub.token', JWT)
    stubFetch(); stubExt(() => null)
    ui()
    const menu = await openMenu()
    expect(within(menu).getByText('Shelia').closest('[data-row]')).toHaveTextContent('Belum terhubung')
    expect(within(menu).getByRole('menuitem', { name: 'Hubungkan Shelia' })).toBeInTheDocument()
  })

  it('Keluar dari MagangHub on another page leaves Hari ini disconnected with an empty form', async () => {
    localStorage.setItem('maganghub.token', JWT)
    localStorage.setItem('maganghub.draft', JSON.stringify({ date: new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10), v: { activity_log: 'rahasia', lesson_learned: 'b', obstacles: 'c' }, point: { lat: -6.2, lng: 106.8 } }))
    stubFetch(); stubExt((m) => (m.type === 'hello' ? { ok: true, version: '1.2.7' } : null))
    ui('/riwayat')
    fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Keluar dari MagangHub' }))
    fireEvent.click(screen.getAllByRole('link', { name: /Hari ini|Absen/ })[0])
    expect(await within(await screen.findByRole('list', { name: 'Tugas hari ini' })).findByText('Belum terhubung')).toBeInTheDocument()
    expect(screen.queryByDisplayValue('rahasia')).toBeNull()
  })

  it('the cards have no Keluar button of their own', async () => {
    saveSession('t', { full_name: 'Budi' })
    localStorage.setItem('maganghub.token', JWT)
    localStorage.setItem('logbook.auth', LB)
    stubFetch(); stubExt((m) => (m.type === 'hello' ? { ok: true, version: '1.2.7' } : null))
    ui('/')
    await screen.findByRole('button', { name: 'Kirim log', hidden: true })
    expect(screen.queryByRole('button', { name: /^Keluar/, hidden: true })).toBeNull()
  })
})
