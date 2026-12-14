import { CheckCircle2, Coffee } from 'lucide-react'
import type { Day, Duty } from './dayModel'
import { holidayName } from '@/lib/holidays'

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
