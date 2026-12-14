import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useSession } from '@/features/session/SessionProvider'
import type { useRemindMe } from '@/features/remind/useRemindMe'
import { todayWIB } from '@/lib/dailyLog'
import { clearLbAuth, getLbAuth } from '@/lib/logbook'
import { getMhToken, signOutMh, tokenExpiry } from '@/lib/maganghub'
import { remindHoliday, remindPlatforms } from '@/lib/remindApi'
import { setTheme, useTheme, type Theme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { useSetupOptional } from '@/features/setup/SetupProvider'

// "Ayu Pratiwi Sari" -> "AP"
const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

type Conn = { name: 'Shelia' | 'MagangHub' | 'Logbook'; state: string; on: boolean; signOut: () => void; connect: string }

/** The avatar menu: who you are, each connected system with its own Keluar, the reminders and the theme. */
export function AccountMenu({ remind }: { remind: ReturnType<typeof useRemindMe> }) {
  const { token, employee, logout } = useSession()
  const { theme } = useTheme()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  // Already on Hari ini: the page hears the request directly (it reads ?do= only when it opens).
  const connect = (to: string) => {
    const d = new URLSearchParams(to.split('?')[1]).get('do')
    if (pathname === '/' && d) window.dispatchEvent(new CustomEvent('phoenix:do', { detail: d }))
    else navigate(to)
  }
  const needsAction = !!useSetupOptional()?.setup.needsAction
  const [, reread] = useState(0) // the MagangHub and Logbook states live in storage: read again on open
  const me = remind.me
  const name = employee?.full_name || me?.name || 'Karyawan'
  const mh = getMhToken()
  const mhExp = mh ? tokenExpiry(mh) : null
  const conns: Conn[] = [
    { name: 'Shelia', on: !!token, state: token ? 'Terhubung' : 'Belum terhubung', connect: '/',
      signOut: () => { void logout(); toast('Keluar dari Shelia') } },
    { name: 'MagangHub', on: !!mh, state: !mh ? 'Belum terhubung' : mhExp && mhExp.getTime() < Date.now() ? 'Kedaluwarsa' : 'Terhubung', connect: '/?do=log',
      signOut: () => { signOutMh(); void remindPlatforms({ maganghub: false }); toast('Keluar dari MagangHub') } },
    { name: 'Logbook', on: !!getLbAuth(), state: getLbAuth() ? 'Terhubung' : 'Belum terhubung', connect: '/?do=log',
      signOut: () => { clearLbAuth(); toast('Keluar dari Logbook') } },
  ]
  const telegram = me && ([me.shelia && 'Shelia', me.maganghub && 'Log'].filter(Boolean).join(' dan ') || 'Tidak ada')

  return (
    <DropdownMenu onOpenChange={(o) => { if (o) { reread((n) => n + 1); void remind.reload() } }}>
      <DropdownMenuTrigger aria-label="Menu akun"
        className="relative grid size-8 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary-ink">
        {initials(name)}
        {needsAction && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-destructive ring-2 ring-card" aria-hidden />}
        {needsAction && <span className="sr-only">Ada koneksi yang perlu tindakan</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 max-md:w-[calc(100vw-1rem)]">
        <DropdownMenuLabel className="font-normal">
          <div className="text-sm font-semibold">{name}</div>
          <div className="text-xs text-muted-foreground">{[employee?.nik, employee?.branch_name].filter(Boolean).join(' · ')}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/koneksi')}>Koneksi</DropdownMenuItem>
        <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground">Akun terhubung</DropdownMenuLabel>
        {conns.map((c) => (
          <div key={c.name} data-row className="flex items-center gap-2 px-2 py-1 text-sm max-md:min-h-12">
            <span className={cn('size-2 shrink-0 rounded-full', c.on ? 'bg-success' : 'bg-muted-foreground/50')} aria-hidden />
            <span className="font-medium">{c.name}</span>
            <span className="flex-1 text-xs text-muted-foreground">{c.state}</span>
            {c.on
              ? <DropdownMenuItem className="h-7 px-2 text-xs" aria-label={`Keluar dari ${c.name}`} onSelect={c.signOut}>Keluar</DropdownMenuItem>
              : <DropdownMenuItem className="h-7 px-2 text-xs text-primary-ink" aria-label={`Hubungkan ${c.name}`} onSelect={() => connect(c.connect)}>Hubungkan</DropdownMenuItem>}
          </div>
        ))}
        {me && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="font-normal">
              <div className="text-xs font-semibold text-muted-foreground">Pengingat Telegram</div>
              <div className="text-sm">{telegram}</div>
            </DropdownMenuLabel>
            {me.admin && (
              <DropdownMenuCheckboxItem checked={me.holiday}
                onCheckedChange={async (on) => { await remindHoliday(todayWIB(), on); await remind.reload() }}>
                Libur hari ini
              </DropdownMenuCheckboxItem>
            )}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground">Tema</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(t) => setTheme(t as Theme)}>
          <DropdownMenuRadioItem value="system">Sistem</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="light">Terang</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">Gelap</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
