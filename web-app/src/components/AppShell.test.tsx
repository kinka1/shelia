import { afterEach, describe, expect, it, vi } from 'vitest'
import { StrictMode } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import App from '@/App'
import AppShell from '@/components/AppShell'
import { SetupProvider } from '@/features/setup/SetupProvider'
import { usePublishDayOpen, usePublishReminder } from '@/features/today/dayContext'
import { SessionProvider } from '@/features/session/SessionProvider'
import { saveSession } from '@/lib/shelia'
import { stubExt } from '@/test/ext'

describe('AppShell', () => {
  afterEach(() => vi.unstubAllGlobals())

  const Publish = ({ n }: { n: number | null }) => { usePublishDayOpen(n); return <h1>Riwayat</h1> }
  const shell = (n: number | null, path = '/riwayat') =>
    render(<MemoryRouter initialEntries={[path]}><SessionProvider><SetupProvider><AppShell><Publish n={n} /></AppShell></SetupProvider></SessionProvider></MemoryRouter>)

  it('the rail is flat: Hari ini, Riwayat, Log API, and Ubah Absen under Admin for a superadmin', () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')))
    saveSession('t', { full_name: 'Andi', role_name: 'Superadmin' })
    render(<MemoryRouter initialEntries={['/log-api']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    const nav = screen.getByRole('navigation', { name: 'Menu utama' })
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(expect.arrayContaining(['Hari ini', 'Riwayat', 'Log API', 'Ubah Absen']))
    expect(within(nav).getByText('Admin')).toBeInTheDocument()
    for (const old of ['Absensi', 'Alat', 'Absen']) expect(within(nav).queryByText(old, { exact: true })).toBeNull()
  })

  it('the badge shows the published open count and hides at 0 or null', () => {
    const { unmount } = shell(2)
    expect(screen.getByRole('link', { name: /Hari ini/ })).toHaveTextContent('2')
    expect(screen.getByLabelText('2 tugas terbuka')).toBeInTheDocument()
    unmount(); shell(0)
    expect(screen.queryByLabelText(/tugas terbuka/)).toBeNull()
  })

  it('the rail footer shows the reminder line Hari ini publishes, and nothing before that', () => {
    const Line = () => { usePublishReminder({ tone: 'aktif', text: 'Pengingat aktif · Berikutnya 17.00, absen pulang.' }); return <h1>Riwayat</h1> }
    const { unmount } = shell(null)
    expect(screen.queryByText(/Pengingat/)).toBeNull()
    unmount()
    render(<MemoryRouter initialEntries={['/riwayat']}><SessionProvider><SetupProvider><AppShell><Line /></AppShell></SetupProvider></SessionProvider></MemoryRouter>)
    expect(within(screen.getByRole('navigation', { name: 'Menu utama' })).getByText('Pengingat aktif · Berikutnya 17.00, absen pulang.')).toBeInTheDocument()
  })

  it('a count published for another day (a tab open past midnight) shows no badge', () => {
    const Old = () => { usePublishDayOpen(3, '2020-01-01'); return <h1>Riwayat</h1> }
    render(<MemoryRouter initialEntries={['/riwayat']}><SessionProvider><SetupProvider><AppShell><Old /></AppShell></SetupProvider></SessionProvider></MemoryRouter>)
    expect(screen.queryByLabelText(/tugas terbuka/)).toBeNull()
    expect(document.title).toBe('Riwayat · Phoenix')
  })

  it('the tab title carries the open count', () => {
    const { unmount } = shell(2)
    expect(document.title).toBe('(2) Riwayat · Phoenix')
    unmount(); shell(0)
    expect(document.title).toBe('Riwayat · Phoenix')
  })

  it('the skip link comes before the rail and points at the main content', () => {
    shell(null)
    const skip = screen.getByRole('link', { name: 'Lompat ke isi utama' })
    expect(skip).toHaveAttribute('href', '#main')
    expect(skip.compareDocumentPosition(screen.getByRole('link', { name: /Hari ini/ })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(document.getElementById('main')).not.toBeNull()
  })

  it('the first load does not focus the h1, also under StrictMode (effects run twice)', () => {
    saveSession('t', { full_name: 'Budi' })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: [] }))))
    render(<StrictMode><MemoryRouter initialEntries={['/log-api']}><SessionProvider><App /></SessionProvider></MemoryRouter></StrictMode>)
    expect(document.activeElement).toBe(document.body)
  })

  it('a route change focuses the page h1; the first load does not', async () => {
    saveSession('t', { full_name: 'Budi' })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: [] }))))
    render(<MemoryRouter initialEntries={['/log-api']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    expect(document.activeElement).toBe(document.body)
    fireEvent.click(screen.getByRole('link', { name: 'Riwayat' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Riwayat' })))
  })

  it('below 768 px a bottom bar replaces the rail and the menu button', () => {
    const real = window.matchMedia
    window.matchMedia = ((q: string) => ({ matches: q === '(max-width: 767px)', addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
    try {
      shell(1)
      const bar = screen.getByRole('navigation', { name: 'Menu utama' })
      expect(bar.className).toMatch(/fixed/)
      expect(within(bar).getByRole('link', { name: /Hari ini/ })).toHaveTextContent('1')
      expect(screen.queryByRole('button', { name: 'Buka menu' })).toBeNull()
    } finally { window.matchMedia = real }
  })

  it('the header shows the WIB clock and no breadcrumb or date chip', () => {
    shell(null)
    const header = screen.getByRole('banner')
    expect(within(header).getByText(/^\d{2}\.\d{2}$/)).toBeInTheDocument()
    expect(within(header).queryByText(/ \/ /)).toBeNull()
    expect(within(header).queryByText(/\d{4}$/)).toBeNull()
  })
  it('shows the rail links and marks the current page', () => {
    saveSession('t', { full_name: 'Budi', nik: '123', branch_name: 'Surabaya' })
    render(
      <MemoryRouter initialEntries={['/log-api']}>
        <SessionProvider>
          <App />
        </SessionProvider>
      </MemoryRouter>,
    )
    for (const name of ['Hari ini', 'Riwayat', 'Log API']) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: 'Log API' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { name: 'Log API' })).toBeVisible()
  })

  it('a rail click cross-fades: the route changes inside a view transition', () => {
    const start = vi.fn((cb: () => void) => { cb(); return { ready: Promise.resolve(), finished: Promise.resolve() } })
    Object.assign(document, { startViewTransition: start })
    window.matchMedia = (() => ({ matches: false, addEventListener() {} })) as unknown as typeof window.matchMedia
    try {
      saveSession('t', { full_name: 'Budi' })
      render(<MemoryRouter initialEntries={['/log-api']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
      fireEvent.click(screen.getByRole('link', { name: 'Riwayat' }))
      expect(start).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('link', { name: 'Riwayat' })).toHaveAttribute('aria-current', 'page')
      fireEvent.click(screen.getByRole('link', { name: 'Hari ini' }), { ctrlKey: true }) // new tab: the browser's job
      expect(start).toHaveBeenCalledTimes(1)
    } finally { delete (document as { startViewTransition?: unknown }).startViewTransition }
  })

  it('a click on the current page adds no history entry', () => {
    Object.assign(document, { startViewTransition: vi.fn((cb: () => void) => { cb(); return { ready: Promise.resolve(), finished: Promise.resolve() } }) })
    window.matchMedia = (() => ({ matches: false, addEventListener() {} })) as unknown as typeof window.matchMedia
    window.history.replaceState(null, '', '/log-api')
    try {
      saveSession('t', { full_name: 'Budi' })
      render(<BrowserRouter><SessionProvider><App /></SessionProvider></BrowserRouter>)
      const n = window.history.length
      fireEvent.click(screen.getByRole('link', { name: 'Log API' }))
      expect(window.history.length).toBe(n)
    } finally {
      delete (document as { startViewTransition?: unknown }).startViewTransition
      window.history.replaceState(null, '', '/')
    }
  })

  it('focus on the dark rail and the code block uses the light ring (the blue ring is 2.86:1 there)', () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')))
    saveSession('t', { full_name: 'Budi' })
    render(<MemoryRouter initialEntries={['/log-api']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    expect(screen.getByRole('navigation', { name: 'Menu utama' }).className).toMatch(/\[&_:focus-visible\]:outline-inverse-link/)
  })

  it('shows Ubah Absen only to a Superadmin', () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')))
    saveSession('t', { full_name: 'Andi', role_name: 'Superadmin' })
    const { unmount } = render(<MemoryRouter initialEntries={['/log-api']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Ubah Absen' })).toHaveAttribute('href', '/ubah-absen')
    unmount()
    saveSession('t', { full_name: 'Budi' })
    render(<MemoryRouter initialEntries={['/log-api']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    expect(screen.queryByRole('link', { name: 'Ubah Absen' })).toBeNull()
  })

  it('shows Ubah Absen when Superadmin comes from /me/access roles', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u: string) =>
      new Response(String(u).startsWith('/api/me/access') ? JSON.stringify({ data: { roles: ['Supervisor', 'Superadmin'] } }) : '{}')))
    saveSession('t', { full_name: 'Andi', role_name: 'Administrator' })
    render(<MemoryRouter initialEntries={['/log-api']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    expect(await screen.findByRole('link', { name: 'Ubah Absen' })).toHaveAttribute('href', '/ubah-absen')
  })

  it('opens without a Shelia login: Absen shows the login in the Shelia card, MagangHub still there', async () => {
    localStorage.clear()
    localStorage.setItem('setup.state', JSON.stringify({ done: true })) // a user past the first run
    const f = vi.fn(async (_u: string) => new Response(JSON.stringify({ data: [] })))
    vi.stubGlobal('fetch', f)
    render(<MemoryRouter initialEntries={['/']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Masuk ke Shelia' })).toBeInTheDocument()
    expect(screen.getByLabelText('NIK')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Log harian', hidden: true })).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Tugas hari ini' })).getAllByText('Perlu login')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Menu akun' })).toBeInTheDocument() // always there, also without Shelia
    expect(f.mock.calls.some(([u]) => String(u).startsWith('/api/'))).toBe(false)
  })

  it('one Riwayat item; the old Riwayat links open the combined page', async () => {
    localStorage.clear()
    localStorage.setItem('setup.state', JSON.stringify({ done: true })) // a user past the first run
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')))
    for (const old of ['/riwayat-shelia', '/riwayat-maganghub']) {
      const { unmount } = render(<MemoryRouter initialEntries={[old]}><SessionProvider><App /></SessionProvider></MemoryRouter>)
      expect(screen.getByRole('heading', { level: 1, name: 'Riwayat' })).toBeInTheDocument()
      expect(await screen.findByText(/Hubungkan Shelia untuk menghitung absen/)).toBeInTheDocument()
      unmount()
    }
    render(<MemoryRouter initialEntries={['/']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    const links = screen.getAllByRole('link').filter((l) => /riwayat/i.test(l.getAttribute('href') ?? ''))
    expect(links.map((l) => [l.textContent, l.getAttribute('href')])).toEqual([['Riwayat', '/riwayat']])
  })
  it('Keluar dari Shelia is in the account menu, not in the Shelia card', async () => {
    saveSession('t', { full_name: 'Budi', nik: '123', branch_name: 'Surabaya' })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: { next_action: 'none', sessions: [] } }))))
    render(<MemoryRouter initialEntries={['/']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    const shelia = (await screen.findByRole('heading', { name: 'Absen', hidden: true })).closest('[data-panel]')!
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Menu akun' }), { button: 0, ctrlKey: false })
    expect(await screen.findByText('Budi')).toBeInTheDocument()
    expect(within(shelia as HTMLElement).queryByRole('button', { name: /Keluar/, hidden: true })).toBeNull()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Keluar dari Shelia' }))
    expect(await screen.findByLabelText('NIK')).toBeInTheDocument()
  })

  it('the top status follows Keluar dari MagangHub (account menu) and Hubungkan', async () => {
    localStorage.clear()
    localStorage.setItem('setup.state', JSON.stringify({ done: true })) // a user past the first run
    localStorage.setItem('maganghub.token', 'mh-tok')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: [], total: 0 }))))
    stubExt((m) => (m.type === 'hello' ? { ok: true, version: '1.1.0' } : { ok: true, token: 'again' }))
    render(<MemoryRouter initialEntries={['/']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    expect(await screen.findByText('Belum diisi')).toBeInTheDocument()
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Menu akun' }), { button: 0, ctrlKey: false })
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Keluar dari MagangHub' }))
    expect(await within(screen.getByRole('list', { name: 'Tugas hari ini' })).findByText('Belum terhubung')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Log harian/ })) // no Shelia login: the user opens the log row
    fireEvent.click(await screen.findByRole('button', { name: 'Hubungkan MagangHub' }))
    expect(await screen.findByText('Belum diisi')).toBeInTheDocument()
  })

  it('Shelia card: no Sesi box, but keeps the check-out window and the HR review note', async () => {
    saveSession('t', { full_name: 'Budi' })
    const today = { next_action: 'check_out', status: 'checked_in', work_date: '2026-11-17', sessions: [{
      session_no: 1, state: 'open', work_date: '2026-11-17', check_in_time: '2026-11-17 07:55:00', needs_hr_review: true,
      shift: { name: 'Pagi', check_out_start_at: '2026-11-17 16:00:00', check_out_end_at: '2026-11-17 18:00:00' },
    }] }
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: today }))))
    render(<MemoryRouter initialEntries={['/']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    expect(await screen.findByText(/Check-out mulai/)).toBeInTheDocument()
    expect(screen.getByText(/Menunggu pemeriksaan HR/)).toBeInTheDocument()
    expect(screen.queryByText(/Sesi 1/)).toBeNull()
  })

  it('a failed first Shelia load offers Coba lagi, and the timeline says the status is not loaded', async () => {
    saveSession('t', { full_name: 'Budi' })
    let fail = true
    vi.stubGlobal('fetch', vi.fn(async (u: string) => String(u).includes('/attendance-integration/user/today') && fail
      ? new Response('{}', { status: 500 }) : new Response(JSON.stringify({ data: { next_action: 'check_in', status: 'not_checked_in', sessions: [] } }))))
    render(<MemoryRouter initialEntries={['/']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    const retry = await screen.findByRole('button', { name: 'Coba lagi' })
    expect(within(screen.getByRole('list', { name: 'Tugas hari ini' })).getAllByText('Status belum dimuat').length).toBeGreaterThan(0)
    fail = false
    fireEvent.click(retry)
    expect(await within(screen.getByRole('list', { name: 'Tugas hari ini' })).findByText('Belum masuk')).toBeInTheDocument()
  })

  it('the Shelia panel has no Muat ulang status button and is never greyed out', async () => {
    saveSession('t', { full_name: 'Budi' })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: { next_action: 'check_in', status: 'not_checked_in', sessions: [] } }))))
    render(<MemoryRouter initialEntries={['/']}><SessionProvider><App /></SessionProvider></MemoryRouter>)
    const shelia = (await screen.findByRole('heading', { name: 'Absen masuk' })).closest('[data-panel]')!
    expect(within(shelia as HTMLElement).queryByRole('button', { name: /Muat ulang/ })).toBeNull()
    expect(shelia.querySelector('[inert]')).toBeNull()
  })
})

describe('AppShell: Telegram reminder', () => {
  afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })
  const INVITE = 'https://t.me/+example'
  const me = (o = {}) => ({ name: 'Budi', shelia: true, maganghub: false, admin: false, holiday: false, invite: INVITE, ...o })
  function stubMe(body: unknown, status = 200) {
    const f = vi.fn(async (u: string, init?: RequestInit) =>
      String(u) === '/remind-api/me' && !init?.method ? new Response(JSON.stringify(body), { status })
        : init?.method === 'PUT' ? new Response(null, { status: 204 }) : new Response(JSON.stringify({ data: [] })))
    vi.stubGlobal('fetch', f)
    return f
  }
  const ui = (path = '/log-api') => render(<MemoryRouter initialEntries={[path]}><SessionProvider><App /></SessionProvider></MemoryRouter>)
  const openMenu = async () => {
    const t = await screen.findByRole('button', { name: 'Menu akun' })
    fireEvent.pointerDown(t, { button: 0, ctrlKey: false, pointerType: 'mouse' })
    return screen.findByRole('menu')
  }

  it('sidebar footer opens the channel and copies its link', async () => {
    saveSession('t', { full_name: 'Budi' })
    stubMe(me())
    const writeText = vi.fn(async () => {})
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    ui()
    const nav = screen.getByRole('navigation', { name: 'Menu utama' })
    const link = await within(nav).findByRole('link', { name: /Channel Telegram/ })
    expect(link).toHaveAttribute('href', INVITE)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    fireEvent.click(within(nav).getByRole('button', { name: 'Salin link channel' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(INVITE))
  })

  it('no invite, or the reminder service off: no channel footer', async () => {
    saveSession('t', { full_name: 'Budi' })
    const f = stubMe({}, 502)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    ui()
    await waitFor(() => expect(f.mock.calls.some(([u]) => String(u) === '/remind-api/me')).toBe(true))
    expect(screen.queryByRole('link', { name: /Channel Telegram/ })).toBeNull()
  })

  it('profile menu shows the reminder status; Libur hari ini only for admins', async () => {
    saveSession('t', { full_name: 'Budi' })
    stubMe(me())
    ui()
    const menu = await openMenu()
    expect(within(menu).getByText('Pengingat Telegram')).toBeInTheDocument()
    expect(within(menu).getByText('Pengingat Telegram').nextElementSibling).toHaveTextContent(/^Shelia$/) // follows Shelia, not the log
    expect(within(menu).queryByRole('menuitemcheckbox', { name: 'Libur hari ini' })).toBeNull()
  })

  it('admin toggles Libur hari ini from the profile menu', async () => {
    saveSession('t', { full_name: 'Budi' })
    const f = stubMe(me({ admin: true }))
    ui()
    const menu = await openMenu()
    const item = within(menu).getByRole('menuitemcheckbox', { name: 'Libur hari ini' })
    expect(item).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(item)
    await waitFor(() => expect(f.mock.calls.some(([u, i]) => u === '/remind-api/holiday' && (i as RequestInit).method === 'PUT')).toBe(true))
  })

  it('the Absen page no longer has the Pengingat Telegram card', async () => {
    saveSession('t', { full_name: 'Budi' })
    stubExt(() => null)
    stubMe(me())
    ui('/')
    await screen.findByRole('link', { name: /Channel Telegram/ })
    expect(screen.queryByRole('heading', { name: /Pengingat Telegram/ })).toBeNull()
  })
})
