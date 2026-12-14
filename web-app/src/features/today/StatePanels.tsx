import { CheckCircle2, Coffee } from 'lucide-react'
import type { Day, Duty } from './dayModel'
import { holidayName } from '@/lib/holidays'

const hm = (ms: number) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms).replace(/[:.]/, '.')
const left = (ms: number) => {
  const m = Math.max(0, Math.ceil(ms / 60_000))
  return m >= 60 ? `${Math.floor(m / 60)} jam${m % 60 ? ` ${m % 60} menit` : ''} lagi` : `${m} menit lagi`
}

/** Only Pulang is left and check-out is not open yet: when it opens, and a ring of the wait since check-in. */
export function WaitPanel({ since, at, now }: { since: number | null; at: number; now: number }) {
  const start = since ?? at - 9 * 3600_000
  const fraction = Math.min(1, Math.max(0, (now - start) / (at - start)))
  const r = 36, c = 2 * Math.PI * r
  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 88 88" className="size-[88px] shrink-0 -rotate-90" aria-hidden data-testid="ring" data-fraction={fraction.toFixed(3)}>
        <circle cx="44" cy="44" r={r} className="fill-none stroke-muted" strokeWidth="8" />
        <circle cx="44" cy="44" r={r} className="fill-none stroke-primary transition-[stroke-dashoffset] duration-travel ease-out" strokeWidth="8"
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - fraction)} />
      </svg>
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">Tinggal pulang</h2>
        <p className="text-sm">Absen pulang dibuka {hm(at)}</p>
        <p className="text-label font-semibold text-primary-ink">{left(at - now)}</p>
      </div>
    </div>
  )
}

/** Every duty is done. `peak` runs the completion motion once (Hari ini decides when). */
export function DonePanel({ duties, peak }: { duties: Duty[]; peak: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span {...(peak && { 'data-peak': '' })}
          className={`grid size-12 place-items-center rounded-full bg-success/10 ${peak ? 'animate-in zoom-in-50 duration-enter ease-spring' : ''}`}>
          <CheckCircle2 className="size-6 text-success-ink" aria-hidden />
        </span>
        <h2 className="text-base font-semibold">Semua beres hari ini</h2>
      </div>
      <ul className="flex flex-col gap-1 text-sm">
        {duties.filter((d) => d.state === 'done').map((d) => (
          <li key={d.key} className="flex justify-between gap-3"><span>{d.label}</span><span className="text-muted-foreground">{d.detail}</span></li>
        ))}
      </ul>
    </div>
  )
}

/** The next Monday–Friday that is not a holiday. */
export function nextWorkDay(date: string): string {
  let t = Date.parse(`${date}T00:00:00Z`)
  for (;;) {
    t += 86_400_000
    const d = new Date(t).toISOString().slice(0, 10), w = new Date(t).getUTCDay()
    if (w !== 0 && w !== 6 && !holidayName(d)) return d
  }
}
const dayName = (date: string) => new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${date}T00:00:00Z`))

/** A weekend or a holiday: nothing is asked today. */
export function RestPanel({ rest, date }: { rest: Day['rest']; date: string }) {
  return (
    <div className="flex items-start gap-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-full border border-dashed"><Coffee className="size-5 text-muted-foreground" aria-hidden /></span>
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">{rest?.label ?? 'Hari libur'}</h2>
        <p className="text-sm">{rest?.label ?? 'Hari libur'}. Tidak ada absen dan log hari ini.</p>
        <p className="text-label text-muted-foreground">Hari kerja berikutnya: {dayName(nextWorkDay(date))}</p>
      </div>
    </div>
  )
}
