import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { toast } from 'sonner'
import { MagangHubCard } from '@/features/maganghub/MagangHubCard'
import { SheliaCard } from '@/features/shelia/SheliaCard'
import { useToday } from '@/features/shelia/useToday'
import { useSession } from '@/features/session/SessionProvider'
import LoginPage from '@/features/session/LoginPage'
import { useRemindMe } from '@/features/remind/useRemindMe'
import { useRemindReport } from '@/features/remind/useRemindReport'
import { usePublishDayOpen, usePublishReminder } from '@/features/today/dayContext'
import { dayModel, nextReminder, panelOf, reminderLine, sheliaDone, type Day, type DutyKey, type Panel } from '@/features/today/dayModel'
import { DonePanel, RestPanel, WaitPanel } from '@/features/today/StatePanels'
import { useSetupOptional } from '@/features/setup/SetupProvider'
import { Link } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import { PanelHost, focusPanel } from '@/features/today/PanelHost'
import { Timeline } from '@/features/today/Timeline'
import { useNow } from '@/features/today/useNow'
import { useFreshness } from '@/features/today/useFreshness'
import { useWibDate } from '@/lib/useWibDate'
import { extRemind, useExtension } from '@/lib/extension'
import { getLbAuth, logDone } from '@/lib/logbook'
import { canTransition } from '@/lib/theme'
import { cn } from '@/lib/utils'

/** Today's done flags for the reminder in the extension. `log` is the merged flag (see logDone). */
export function remindStatus(today: any, log: boolean, date: string) {
  const masuk = sheliaDone(today)
  return { date, masuk, pulang: masuk && today?.next_action !== 'check_out', log }
}

const longDate = (date: string) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T05:00:00Z`))

function Progress({ day, date }: { day: Day; date: string }) {
  const counted = day.duties.filter((d) => d.state !== 'rest')
  const done = counted.filter((d) => d.state === 'done').length
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h1 className="text-xl font-semibold tracking-[-0.02em]">Hari ini</h1>
      <span className="text-sm text-muted-foreground">{longDate(date)}</span>
      <span className="flex-1" />
      {counted.length > 0 && (
        <span className="flex items-center gap-3">
          <span className="text-label font-semibold text-muted-foreground">{done} dari {counted.length} selesai</span>
          <span className="flex gap-1" aria-hidden>
            {counted.map((d) => (
              <span key={d.key} data-testid="segment" data-done={d.state === 'done'}
                className={cn('h-1.5 w-8 rounded-full transition-colors duration-travel ease-out', d.state === 'done' ? 'bg-success' : 'bg-border')} />
            ))}
          </span>
        </span>
      )}
    </div>
  )
}

/** A tab left open past midnight: the whole day is keyed by the date, so the new day starts from empty state
 *  (Shelia status, sent time, Logbook, form texts) and nothing from yesterday is ever reported as today's. */
export default function Absen() {
  const date = useWibDate()
  const shown = useRef(date)
  useEffect(() => {
    if (shown.current === date) return
    shown.current = date
    toast('Hari sudah berganti. Status hari ini dimuat ulang.')
  }, [date])
  return <AbsenDay key={date} date={date} />
}

function AbsenDay({ date }: { date: string }) {
  const { token, employee } = useSession()
  const shelia = useToday(!!token)
  const [sentAt, setSentAt] = useState<string | null>(null)
  const [mhConnected, setMhConnected] = useState(false)
  const [mhKnown, setMhKnown] = useState(false) // MagangHub answered today's check at least once
  const onSentAt = useCallback((s: string | null) => { setSentAt(s); setMhKnown(true) }, [])
  const [lb, setLb] = useState<{ connected: boolean; sent: boolean; error: boolean; checking?: boolean }>(() => ({ connected: !!getLbAuth(), sent: false, error: false, checking: !!getLbAuth() }))
  const { me } = useRemindMe()
  const now = useNow(30_000)
  const log = logDone({ mhSent: !!sentAt, lbConnected: lb.connected, lbSent: lb.sent })
  const status = token && shelia.today ? JSON.stringify(remindStatus(shelia.today, log, date)) : ''
  useEffect(() => { if (status) void extRemind({ status: JSON.parse(status) }) }, [status])
  // Telegram's "Log" is the MagangHub log only; the internal Logbook stays in the Chrome reminder (`log` above).
  useRemindReport({ date, sheliaToken: token, sheliaName: employee?.full_name, sheliaToday: shelia.today, mhConnected, log: !!sentAt })

  const day = dayModel({ date, now, holiday: !!me?.holiday, shelia: { loggedIn: !!token, today: shelia.today, failed: !!shelia.error && !shelia.today }, mh: { connected: mhConnected, sentAt: sentAt?.replace(':', '.') ?? null }, lb })
  // No badge on a weekend or holiday, and none until today's status has loaded.
  usePublishDayOpen(day.ready && !(day.rest && day.rest.kind !== 'leave') ? day.open : null, date)
  // Settled: Shelia loaded, MagangHub answered, Logbook not checking. Before that, changes are only the page loading.
  const settled = day.ready && mhKnown && !lb.checking

  // The rail footer: the next Chrome reminder from the shift times Phoenix already sends to the extension.
  const ext = useExtension()
  const last = Array.isArray(shelia.today?.sessions) ? shelia.today.sessions.at(-1) : null
  const shiftMs = (hms: unknown) => (typeof hms === 'string' && /^\d\d:\d\d/.test(hms) ? Date.parse(`${date}T${hms.slice(0, 5)}:00+07:00`) : null)
  const endMs = (v: unknown) => (typeof v === 'string' ? Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(v) ? v : `${v.replace(' ', 'T')}+07:00`) : null)
  const next = nextReminder({ masukEnd: shiftMs(shelia.shifts[0]?.check_in_end), pulangAt: day.checkOutAt, tutupAt: endMs(last?.shift?.check_out_end_at) }, day, now)
  usePublishReminder(day.ready ? reminderLine({ ext: !!ext.version, telegram: !!me, day, next }) : null, date)

  // The completion peak: once, when the last duty finishes while the page is open; never on a reload of a finished day.
  const seen = useRef<Panel | null>(null)
  const [peak, setPeak] = useState(false)
  useEffect(() => {
    if (!settled) return
    const before = seen.current
    seen.current = day.next
    if (day.next !== 'done' || before === null || before === 'done') return
    try { if (localStorage.getItem('hariini.peak') === date) return; localStorage.setItem('hariini.peak', date) } catch { /* storage blocked */ }
    setPeak(true)
  }, [settled, day.next, date])

  // The panel follows the next step, unless the user picked one, or is typing in the shown one when the step changes.
  const [picked, setPicked] = useState<Panel | null>(null)
  const shown = picked ?? day.next
  const lastShown = useRef(shown)
  const lastNext = useRef(day.next)
  useLayoutEffect(() => {
    if (lastNext.current === day.next) return
    lastNext.current = day.next
    const el = document.activeElement
    const typing = !!el?.matches('input, textarea, select') && !!document.querySelector(`[data-panel="${lastShown.current}"]`)?.contains(el)
    setPicked(typing ? lastShown.current : null)
  }, [day.next])
  useEffect(() => { lastShown.current = shown }, [shown])

  function pick(k: DutyKey) {
    const p = panelOf(k, day)
    const swap = () => setPicked(p)
    if (p !== shown && canTransition()) document.startViewTransition(() => flushSync(swap)).updateCallbackDone.then(() => focusPanel(p))
    else { flushSync(swap); focusPanel(p) }
  }

  // Fresh without a button: reload on return after a minute away, and when the connection comes back.
  const [reloadKey, setReloadKey] = useState(0)
  const { online, backOnline } = useFreshness(() => { void shelia.reload('Muat ulang status'); setReloadKey((n) => n + 1) })
  const refreshing = shelia.loading && !!shelia.today

  // ?do=masuk|pulang|log (reminder links): open that panel with focus on its control, or say it is done already.
  const deep = useRef<string | null>(null)
  if (deep.current === null) {
    const q = new URLSearchParams(window.location.search)
    deep.current = q.get('do') ?? (q.get('generate') ? 'log' : '')
  }
  const openDeep = (d: string) => {
    const q = new URLSearchParams(window.location.search)
    if (q.has('do')) { q.delete('do'); window.history.replaceState(window.history.state, '', window.location.pathname + (q.size ? `?${q}` : '') + window.location.hash) }
    const duty = day.duties.find((x) => x.key === d)
    if (!duty) return
    if (duty.state === 'done') {
      const time = duty.detail.split(' ').pop()
      toast(duty.key === 'log' ? `Log harian sudah terkirim ${time}` : `${duty.label} sudah tercatat ${time}`)
      const h = document.querySelector<HTMLElement>('h1'); h?.setAttribute('tabindex', '-1'); h?.focus()
      return
    }
    const p = panelOf(duty.key, day)
    flushSync(() => setPicked(p))
    document.querySelector<HTMLElement>(`[data-panel="${p}"] ${p === 'log' ? 'textarea' : 'button:not(:disabled)'}`)?.focus()
  }
  useEffect(() => {
    const d = deep.current
    if (!d || !day.ready) return
    deep.current = ''
    openDeep(d)
  }, [day.ready]) // eslint-disable-line react-hooks/exhaustive-deps
  // The account menu's Hubungkan while this page is open.
  const openDeepRef = useRef(openDeep)
  openDeepRef.current = openDeep
  useEffect(() => {
    const h = (e: Event) => openDeepRef.current(String((e as CustomEvent).detail))
    window.addEventListener('phoenix:do', h)
    return () => window.removeEventListener('phoenix:do', h)
  }, [])

  // First run only: a panel whose duty needs an unfinished required step points to Siapkan instead.
  const setupCtx = useSetupOptional()
  const open = (k: string) => setupCtx?.setup.steps.find((s) => s.key === k)?.state === 'open'
  const setupCard = setupCtx && !setupCtx.stored.done ? (
    <div className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">Siapkan Phoenix dulu</h2>
      <p className="text-sm text-muted-foreground">{3 - setupCtx.setup.requiredLeft} dari 3 wajib selesai.</p>
      <Link to="/siapkan" className={buttonVariants({ className: 'self-start' })}>Lanjutkan</Link>
    </div>
  ) : null
  const needsSetup = { shelia: !!setupCard && open('shelia'), log: !!setupCard && (open('ext') || open('mh')) }

  // One polite sentence per change, for screen readers: the duty that changed and the progress. Nothing on load.
  const lastDuties = useRef<Record<string, string> | null>(null)
  const [said, setSaid] = useState('')
  const dutyKey = day.duties.map((d) => `${d.key}=${d.state}:${d.detail}`).join('|')
  useEffect(() => {
    if (!settled) return
    const now = Object.fromEntries(day.duties.map((d) => [d.key, `${d.state}:${d.detail}`]))
    const before = lastDuties.current
    lastDuties.current = now
    if (!before) return
    const changed = day.duties.filter((d) => before[d.key] !== now[d.key])
    if (!changed.length) return
    const counted = day.duties.filter((d) => d.state !== 'rest')
    setSaid(`${changed.map((d) => `${d.label}: ${d.detail}`).join('. ')}. ${counted.filter((d) => d.state === 'done').length} dari ${counted.length} selesai.`)
  }, [dutyKey, settled]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col gap-5">
      <Progress day={day} date={date} />
      {(!online || backOnline) && (
        <p role="status" className="rounded-lg bg-inverse px-4 py-3 text-sm text-inverse-foreground animate-in fade-in slide-in-from-top-1 duration-enter">
          {online ? 'Terhubung lagi. Status diperbarui.' : 'Tidak ada koneksi internet. Teks Anda tersimpan di browser ini. Absen dan kirim log menunggu koneksi.'}
        </p>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(260px,320px)_1fr]">
        <div className="rounded-lg border bg-card p-2"><Timeline day={day} onPick={pick} /></div>
        <PanelHost show={shown} refreshing={refreshing} panels={{
          login: <LoginPage />,
          shelia: needsSetup.shelia ? setupCard : token ? <SheliaCard {...shelia} offline={!online} visible={shown === 'shelia'} /> : null,
          log: needsSetup.log ? setupCard : <MagangHubCard onSentAt={onSentAt} onConnected={setMhConnected} onLogbook={setLb} visible={shown === 'log'} reloadKey={reloadKey} offline={!online} />,
          wait: day.checkOutAt ? <WaitPanel since={day.checkInAt} at={day.checkOutAt} now={now} /> : null,
          done: <DonePanel duties={day.duties} peak={peak} />,
          rest: <RestPanel rest={day.rest} date={date} />,
        }} />
      </div>
      <p className="sr-only" aria-live="polite">{said}</p>
    </div>
  )
}
