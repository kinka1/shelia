import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { toast } from 'sonner'
import { MagangHubCard } from '@/features/maganghub/MagangHubCard'
import { SheliaCard } from '@/features/shelia/SheliaCard'
import { useToday } from '@/features/shelia/useToday'
import { useSession } from '@/features/session/SessionProvider'
import LoginPage from '@/features/session/LoginPage'
import { useRemindMe } from '@/features/remind/useRemindMe'
import { useRemindReport } from '@/features/remind/useRemindReport'
import { usePublishDayOpen } from '@/features/today/dayContext'
import { dayModel, panelOf, sheliaDone, type Day, type DutyKey, type Panel } from '@/features/today/dayModel'
import { PanelHost, focusPanel } from '@/features/today/PanelHost'
import { Timeline } from '@/features/today/Timeline'
import { useNow } from '@/features/today/useNow'
import { useWibDate } from '@/lib/useWibDate'
import { extRemind } from '@/lib/extension'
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
                className={cn('h-1.5 w-8 rounded-full transition-colors duration-travel ease-out', d.state === 'done' ? 'bg-success' : 'bg-muted')} />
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
  const [lb, setLb] = useState(() => ({ connected: !!getLbAuth(), sent: false, error: false }))
  const { me } = useRemindMe()
  const now = useNow(30_000)
  const log = logDone({ mhSent: !!sentAt, lbConnected: lb.connected, lbSent: lb.sent })
  const status = token && shelia.today ? JSON.stringify(remindStatus(shelia.today, log, date)) : ''
  useEffect(() => { if (status) void extRemind({ status: JSON.parse(status) }) }, [status])
  useRemindReport({ date, sheliaToken: token, sheliaName: employee?.full_name, sheliaToday: shelia.today, mhConnected, log })

  const day = dayModel({ date, now, holiday: !!me?.holiday, shelia: { loggedIn: !!token, today: shelia.today }, mh: { connected: mhConnected, sentAt: sentAt?.replace(':', '.') ?? null }, lb })
  // No badge on a weekend or holiday, and none until today's status has loaded.
  usePublishDayOpen(day.ready && !(day.rest && day.rest.kind !== 'leave') ? day.open : null)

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

  // One polite sentence when a duty changes, for screen readers.
  const said = day.duties.map((d) => `${d.label} ${d.detail}`).join('. ')

  return (
    <div className="flex flex-col gap-5">
      <Progress day={day} date={date} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(260px,320px)_1fr]">
        <div className="rounded-lg border bg-card p-2"><Timeline day={day} onPick={pick} /></div>
        <PanelHost show={shown} panels={{
          login: <LoginPage />,
          shelia: token ? <SheliaCard {...shelia} /> : null,
          log: <MagangHubCard onSentAt={setSentAt} onConnected={setMhConnected} onLogbook={setLb} visible={shown === 'log'} />,
          wait: <h2 className="text-base font-semibold">Tinggal pulang</h2>,
          done: <h2 className="text-base font-semibold">Semua beres hari ini</h2>,
          rest: <h2 className="text-base font-semibold">{day.rest?.label ?? 'Hari libur'}</h2>,
        }} />
      </div>
      <p className="sr-only" aria-live="polite">{day.ready ? `${said}.` : ''}</p>
    </div>
  )
}
