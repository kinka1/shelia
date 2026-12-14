import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { CalendarCheck, CalendarDays, ListChecks, ScrollText, UserCog, type LucideIcon } from 'lucide-react'
import { Toaster } from '@/components/ui/sonner'
import ThemeToggle from '@/components/ThemeToggle'
import { AccountMenu } from '@/components/AccountMenu'
import { useSession } from '@/features/session/SessionProvider'
import { TelegramFooter } from '@/features/remind/TelegramFooter'
import { useSetup } from '@/features/setup/SetupProvider'
import { DayProvider, useDayOpen, useReminder, type Reminder } from '@/features/today/dayContext'
import { useNow } from '@/features/today/useNow'
import { canTransition } from '@/lib/theme'
import { wib } from '@/lib/time'
import { useMedia } from '@/lib/useMedia'
import { cn } from '@/lib/utils'

type Item = { to: string; label: string; icon: LucideIcon; admin?: true; count?: number }
const ITEMS: Item[] = [
  { to: '/', label: 'Hari ini', icon: CalendarCheck },
  { to: '/riwayat', label: 'Riwayat', icon: CalendarDays },
  { to: '/log-api', label: 'Log API', icon: ScrollText },
  { to: '/ubah-absen', label: 'Ubah Absen', icon: UserCog, admin: true },
]
const PHONE = '(max-width: 767px)'

function Badge({ n, what = 'tugas terbuka' }: { n: number | null; what?: string }) {
  if (!n) return null
  return (
    <span aria-label={`${n} ${what}`}
      className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground animate-in zoom-in-95 duration-state">
      {n}
    </span>
  )
}

/** A 200 ms cross-fade between pages (index.css). BrowserRouter ignores NavLink's viewTransition prop, so the
 *  links start the transition themselves. Modified clicks open a tab: that stays the browser's job. */
function useGo() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (e: MouseEvent<HTMLAnchorElement>, to: string) => {
    // The current page: NavLink replaces the entry itself, so Back still needs one press.
    if (to === pathname || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !canTransition()) return
    e.preventDefault()
    document.startViewTransition(() => flushSync(() => navigate(to)))
  }
}

function Rail({ items, invite, open, reminder }: { items: Item[]; invite?: string | null; open: number | null; reminder: Reminder }) {
  const go = useGo()
  return (
    <nav aria-label="Menu utama" className="flex h-full flex-col bg-sidebar px-3 py-4 text-sidebar-foreground [&_:focus-visible]:outline-inverse-link">
      <div className="flex items-center gap-3 px-2 pb-4 pt-1 text-base font-bold text-white">
        <img src="/phoenix.svg" alt="" className="size-10" />
        Phoenix
      </div>
      {items.map((i, n) => (
        <div key={i.to}>
          {i.admin && items[n - 1] && !items[n - 1].admin && <div className="px-3 pb-1 pt-4 text-xs">Admin</div>}
          <NavLink to={i.to} end onClick={(e) => go(e, i.to)}
            className={({ isActive }) => cn(
              'flex h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-fade hover:bg-sidebar-accent hover:text-white',
              isActive && 'bg-sidebar-accent font-semibold text-white',
            )}>
            {({ isActive }) => (<>
              <span className={cn('size-2 rounded-full bg-sidebar-foreground/50 transition-colors duration-fade', isActive && 'bg-sidebar-active')} />
              <span className="flex-1">{i.label}</span>
              {i.to === '/' && <Badge n={open} />}
              {i.to === '/siapkan' && <Badge n={i.count ?? null} what="langkah belum selesai" />}
            </>)}
          </NavLink>
        </div>
      ))}
      <div className="mt-auto flex flex-col gap-2">
        {reminder && (
          <p className="flex items-start gap-2 px-2 text-label">
            <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', reminder.tone === 'aktif' ? 'bg-success' : reminder.tone === 'sebagian' ? 'bg-warning' : 'bg-sidebar-foreground/50')} aria-hidden />
            {reminder.text}
          </p>
        )}
        {invite && <TelegramFooter invite={invite} />}
      </div>
    </nav>
  )
}

function BottomBar({ items, open }: { items: Item[]; open: number | null }) {
  const go = useGo()
  return (
    <nav aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-20 flex bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground [&_:focus-visible]:outline-inverse-link">
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} end onClick={(e) => go(e, i.to)}
          className={({ isActive }) => cn('flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs', isActive && 'font-semibold text-white')}>
          {({ isActive }) => (<>
            <span className={cn('relative grid h-8 w-14 place-items-center rounded-full transition-colors duration-state', isActive && 'bg-sidebar-accent')}>
              <i.icon className={cn('size-5', isActive && 'text-sidebar-active')} aria-hidden />
              {i.to === '/' && <span className="absolute -right-1 -top-1"><Badge n={open} /></span>}
            </span>
            {i.label}
          </>)}
        </NavLink>
      ))}
    </nav>
  )
}

function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { superadmin } = useSession()
  const { remind, setup } = useSetup()
  const open = useDayOpen()
  const reminder = useReminder()
  const phone = useMedia(PHONE)
  const now = useNow(30_000)
  // "Siapkan Phoenix" stays in the rail while a setup step is neither done nor skipped.
  const left = setup.requiredLeft + setup.optionalLeft
  const items = [...(left ? [{ to: '/siapkan', label: 'Siapkan Phoenix', icon: ListChecks, count: left }] : []), ...ITEMS.filter((i) => superadmin || !i.admin)]
  const page = items.find((i) => i.to === pathname)?.label ?? { '/siapkan': 'Siapkan Phoenix', '/koneksi': 'Koneksi' }[pathname] ?? 'Phoenix'

  useEffect(() => { document.title = `${open ? `(${open}) ` : ''}${page} · Phoenix` }, [open, page])
  // A route change starts at the top with focus on the new page's h1; the first load leaves focus alone.
  // Compared with the last path, not a "first run" flag: StrictMode runs effects twice on mount.
  const lastPath = useRef(pathname)
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    ;(document.scrollingElement ?? document.documentElement).scrollTop = 0
    const h = document.querySelector<HTMLElement>('#main h1')
    h?.setAttribute('tabindex', '-1')
    h?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#main" className="sr-only rounded-md bg-card px-3 py-2 text-sm font-semibold focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50">
        Lompat ke isi utama
      </a>
      {!phone && (
        <aside className="fixed inset-y-0 left-0 w-[210px]">
          <Rail items={items} invite={remind.me?.invite} open={open} reminder={reminder} />
        </aside>
      )}
      <div className={phone ? 'pb-24' : 'pl-[210px]'}>
        <header className={cn('sticky top-0 z-10 flex items-center gap-3 border-b bg-card px-5', phone ? 'h-[52px]' : 'h-14')}>
          {phone
            ? <span className="flex items-center gap-2 text-base font-bold"><img src="/phoenix.svg" alt="" className="size-7" />Phoenix</span>
            : <span className="text-sm font-semibold">{page}</span>}
          <span className="flex-1" />
          {!phone && <time dateTime={new Date(now).toISOString()} className="text-sm font-semibold tabular-nums text-muted-foreground">{wib(now).replace(':', '.')}</time>}
          <ThemeToggle />
          <AccountMenu remind={remind} />
        </header>
        <main id="main" tabIndex={-1} className="flex flex-col gap-4 p-5 outline-none">{children}</main>
      </div>
      {phone && <BottomBar items={items} open={open} />}
      <Toaster />
    </div>
  )
}

export default function AppShell({ children }: { children: ReactNode }) {
  return <DayProvider><Shell>{children}</Shell></DayProvider>
}
