import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, CircleDashed, CircleDot, PieChart } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useSession } from '@/features/session/SessionProvider'
import { todayWIB } from '@/lib/dailyLog'
import { getLbAuth, lbMonth } from '@/lib/logbook'
import { bucketOf, BUCKET, fetchMhMonth, fetchSheliaMonth, KIND_LABEL, riwayatMonth, weekday, type DayKind, type LbRow, type Mark, type RDay, type SheliaRow } from '@/lib/riwayat'
import type { MhLog, MhStatus } from '@/lib/maganghub'
import { useMedia } from '@/lib/useMedia'
import { canTransition } from '@/lib/theme'
import { cn } from '@/lib/utils'

const MH_SITE = 'https://monev.maganghub.kemnaker.go.id/'
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
const HEAD = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const COLS = 'grid grid-cols-[repeat(5,minmax(0,1fr))_repeat(2,minmax(0,0.6fr))] gap-1 md:grid-cols-[repeat(5,minmax(0,1fr))_repeat(2,minmax(0,0.6fr))_minmax(0,0.9fr)]'
const monthTitle = (p: string) => `${MONTHS[Number(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}`
const shiftMonth = (p: string, by: number) => {
  const [y, m] = p.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + by, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
const hm = (t?: string | null) => (t ? (t.slice(11, 16) || 'Belum ada').replace(':', '.') : 'Belum ada')
const short = (date: string) => `${Number(date.slice(8))} ${SHORT[Number(date.slice(5, 7)) - 1]}`
const longDate = (date: string) => `${DAYS[weekday(date)]}, ${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`

const ICON: Record<DayKind, { icon: typeof CheckCircle2; ink: string }> = {
  lengkap: { icon: CheckCircle2, ink: 'text-success-ink' },
  belum: { icon: PieChart, ink: 'text-warning-ink' },
  tindakan: { icon: AlertTriangle, ink: 'text-destructive-ink' },
  off: { icon: CircleDashed, ink: 'text-muted-foreground' },
  today: { icon: CircleDot, ink: 'text-primary-ink' },
  later: { icon: CircleDashed, ink: 'text-muted-foreground' },
}
const MARK: Record<Mark, string> = {
  done: 'bg-success-ink', rejected: 'bg-destructive-ink', missing: 'bg-border', excused: 'bg-transparent', unknown: 'border border-dashed border-muted-foreground',
}

type Lb = LbRow[] | 'none' | { error: string }
type Data = { period: string; shelia: SheliaRow[] | { error: string } | null; mh: { status: MhStatus; logs: MhLog[]; error?: string; capped?: string }; lb: Lb }
type SorotKey = 'lengkap' | 'tindakan' | 'log' | 'lb' | 'late'
const MATCH: Record<SorotKey, (d: RDay) => boolean> = {
  lengkap: (d) => d.kind === 'lengkap', tindakan: (d) => d.kind === 'tindakan', log: (d) => !!d.log, lb: (d) => !!d.lb, late: (d) => d.late,
}

function copy(text: string) {
  void navigator.clipboard?.writeText(text).then(() => toast('Disalin'), () => toast.error('Tidak bisa menyalin di browser ini'))
}
const logText = (l: MhLog) => `Aktivitas:\n${l.activity_log ?? ''}\n\nPembelajaran:\n${l.lesson_learned ?? ''}\n\nKendala:\n${l.obstacles ?? ''}`
const outText = (d: RDay) => `Saya lupa absen pulang pada ${longDate(d.date)}. Mohon koreksi jam pulang saya.`

/** Riwayat: one state per day, problems first, the day beside the calendar. */
export default function Riwayat() {
  const { token } = useSession()
  const today = todayWIB()
  const current = today.slice(0, 7)
  const phone = useMedia('(max-width: 767px)')
  const [period, setPeriod] = useState(current)
  const [data, setData] = useState<Data | null>(null)
  const [reload, setReload] = useState(0)
  const [pages, setPages] = useState(10) // MagangHub pages read per month; Muat lagi reads 10 more
  const [picked, setPicked] = useState<string | null>(null)
  const [sorot, setSorot] = useState<SorotKey | null>(null)
  const seq = useRef(0)
  const cells = useRef(new Map<string, HTMLElement>())
  const detail = useRef<HTMLElement>(null)

  useEffect(() => {
    const id = ++seq.current
    const auth = getLbAuth()
    void Promise.all([
      token ? fetchSheliaMonth(period) : Promise.resolve(null),
      fetchMhMonth(period, pages),
      auth ? lbMonth(auth, period).then((r): Lb => ('error' in r ? { error: r.error } : r.rows)) : Promise.resolve<Lb>('none'),
    ]).then(([shelia, mh, lb]) => { if (id === seq.current) setData({ period, shelia, mh, lb }) }) // an older month's answer is dropped
  }, [period, token, reload, pages])

  const ready = data?.period === period ? data : null
  const mhOk = !!ready && ready.mh.status === 'ok' && !ready.mh.error
  // A past month with no record in any source is empty (before the internship), not a month of missing days.
  const empty = !!ready && period < current && Array.isArray(ready.shelia) && !ready.shelia.length && mhOk && !ready.mh.logs.length
    && (!Array.isArray(ready.lb) || !ready.lb.length)
  const month = riwayatMonth(empty ? { period, today, shelia: 'unknown', logs: 'unknown', lb: 'unknown' } : {
    period, today,
    shelia: ready && Array.isArray(ready.shelia) ? ready.shelia : 'unknown',
    logs: mhOk ? ready!.mh.logs : 'unknown',
    logsFrom: ready?.mh.capped,
    lb: !ready ? 'unknown' : Array.isArray(ready.lb) ? ready.lb : ready.lb === 'none' ? 'none' : 'unknown',
  })
  const selected = picked && picked.startsWith(period) ? picked : period === current ? today : `${period}-01`
  const day = month.days.find((d) => d.date === selected)
  const title = monthTitle(period)

  // Month change: the grid slides (index.css, view-transition-name cal); instant without motion.
  function goMonth(p: string) {
    const travel = p > period ? 'next' : 'prev'
    if (!canTransition()) return setPeriod(p)
    document.documentElement.dataset.travel = travel
    document.startViewTransition(() => flushSync(() => setPeriod(p)))
  }
  function pick(date: string, focus = false) {
    setPicked(date)
    if (date.slice(0, 7) !== period) setPeriod(date.slice(0, 7))
    if (focus) requestAnimationFrame(() => cells.current.get(date)?.focus())
    if (phone) requestAnimationFrame(() => {
      const r = detail.current?.getBoundingClientRect()
      if (r && r.top > innerHeight) detail.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
    })
  }
  function onKey(e: KeyboardEvent, date: string) {
    const w = weekday(date)
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return pick(date) }
    let next: string
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      const p = shiftMonth(date.slice(0, 7), e.key === 'PageUp' ? -1 : 1)
      const [y, m] = p.split('-').map(Number)
      next = `${p}-${String(Math.min(Number(date.slice(8)), new Date(Date.UTC(y, m, 0)).getUTCDate())).padStart(2, '0')}`
    } else {
      const to = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -w, End: 6 - w } as Record<string, number>)[e.key]
      if (to === undefined) return
      next = addDays(date, to)
    }
    e.preventDefault()
    if (next.slice(0, 7) > current) return
    pick(next, true)
  }

  // Weeks of the month, Monday first; null pads the first and last week.
  const weeks: (RDay | null)[][] = []
  for (const d of month.days) {
    if (!weeks.length || weekday(d.date) === 0) weeks.push(Array(7).fill(null))
    weeks[weeks.length - 1][weekday(d.date)] = d
  }
  const c = month.counts
  const summary: [SorotKey, string, string | number | null][] = [
    ['lengkap', 'Hari lengkap', ready && !empty && c.workDays ? `${c.lengkap} dari ${c.workDays}` : null],
    ['tindakan', 'Perlu tindakan', c.tindakan],
    ['log', 'Log harian', c.logs],
    ...(ready?.lb === 'none' ? [] : [['lb', 'Logbook', c.lb] as [SorotKey, string, number | null]]),
    ['late', 'Terlambat', c.late],
  ]
  const retry = <Button variant="link" className="h-auto p-0" onClick={() => setReload((n) => n + 1)}>Coba lagi</Button>
  const toToday = <Link to="/" className="font-medium text-primary-ink underline underline-offset-2">Buka Hari ini</Link>

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-xl font-semibold tracking-[-0.02em]">Riwayat</h1>
        <span className="flex-1" />
        <div className="flex items-center gap-2 max-md:w-full">
        <Button variant="outline" size="icon" className="max-md:size-11" aria-label="Bulan sebelumnya" onClick={() => goMonth(shiftMonth(period, -1))}><ChevronLeft aria-hidden /></Button>
        <span className="min-w-36 text-center text-base font-semibold max-md:flex-1" aria-live="polite">{title}</span>
        <Button variant="outline" size="icon" className="max-md:size-11" aria-label="Bulan berikutnya" disabled={period >= current} onClick={() => goMonth(shiftMonth(period, 1))}><ChevronRight aria-hidden /></Button>
        <Button variant="outline" disabled={period === current} onClick={() => goMonth(current)}>Bulan ini</Button>
        </div>
      </div>

      <p className="text-base font-semibold">{!ready ? `Memuat ${title}…` : empty ? `Belum ada catatan di ${title}.` : c.workDays ? `${c.lengkap} dari ${c.workDays} hari kerja lengkap` : 'Belum ada hari kerja yang bisa dihitung.'}</p>
      {empty && <Button variant="outline" className="self-start" onClick={() => goMonth(current)}>Ke bulan ini</Button>}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Sorot hari">
        {summary.map(([k, label, v]) => (
          <button key={k} type="button" aria-pressed={sorot === k} disabled={!ready || v === null}
            onClick={() => setSorot(sorot === k ? null : k)}
            className={cn('flex items-baseline gap-2 rounded-md border bg-card px-3 py-2 text-sm transition-colors duration-fade hover:bg-muted disabled:opacity-45',
              sorot === k && 'border-primary bg-primary/5')}>
            <span className="text-muted-foreground">{label}</span>
            <span className={cn('font-semibold tabular-nums', k === 'tindakan' && typeof v === 'number' && v > 0 && 'text-destructive-ink')}>{v ?? '?'}</span>
          </button>
        ))}
      </div>

      {ready && (
        <div className="flex flex-col gap-1 text-label">
          {!token && <p>Hubungkan Shelia untuk menghitung absen. {toToday}</p>}
          {ready.shelia && 'error' in ready.shelia && <p className="text-destructive-ink">Absen Shelia tidak dimuat. {ready.shelia.error} {retry}</p>}
          {ready.mh.status === 'none' && <p>Hubungkan MagangHub untuk menghitung log. {toToday}</p>}
          {ready.mh.status === 'expired' && <p>Token MagangHub kedaluwarsa. {toToday}</p>}
          {ready.mh.status === 'ok' && ready.mh.error && <p className="text-destructive-ink">Log MagangHub tidak dimuat. {ready.mh.error} {retry}</p>}
          {ready.mh.capped && ready.mh.capped.startsWith(period) && <p>Log sebelum {short(ready.mh.capped)} tidak dimuat. <Button variant="link" className="h-auto p-0" onClick={() => setPages((n) => n + 10)}>Muat lagi</Button></p>}
          {typeof ready.lb === 'object' && 'error' in ready.lb && <p className="text-destructive-ink">Logbook tidak dimuat. {retry}</p>}
        </div>
      )}

      {ready && month.actions.length > 0 && (
        <section aria-label="Perlu tindakan" className="flex flex-col gap-2 rounded-lg border bg-card p-4">
          <h2 className="text-sm font-semibold">Perlu tindakan ({month.actions.length})</h2>
          {month.actions.map((d) => (
            <div key={d.date} className="flex flex-wrap items-center gap-2 border-t pt-2 text-sm first-of-type:border-0 first-of-type:pt-0">
              <AlertTriangle className="size-4 text-destructive-ink" aria-hidden />
              <button type="button" className="font-medium underline-offset-2 hover:underline" onClick={() => pick(d.date)}>
                {d.missedOut ? `Belum check-out ${short(d.date)}` : `Log ${short(d.date)} ditolak`}
              </button>
              <span className="flex-1" />
              {d.missedOut ? (<>
                <span className="text-label text-muted-foreground">Ajukan koreksi lewat aplikasi Shelia atau HR.</span>
                <Button size="sm" variant="outline" onClick={() => copy(outText(d))}>Salin teks</Button>
              </>) : (<>
                <Button size="sm" variant="outline" onClick={() => d.log && copy(logText(d.log))}>Salin teks</Button>
                <a href={MH_SITE} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: 'sm', variant: 'outline' })}>Buka MagangHub</a>
              </>)}
            </div>
          ))}
        </section>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_minmax(320px,400px)]">
        <section aria-label="Kalender" className="relative flex flex-col gap-3 rounded-lg border bg-card p-3">
          {!ready && <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden rounded-t-lg" aria-hidden><div className="h-full w-1/3 bg-primary animate-progress-sweep" /></div>}
          <div role="grid" aria-label={`Kalender ${title}`} className="flex flex-col gap-1 [view-transition-name:cal]">
            <div role="row" className={COLS}>
              {HEAD.map((h) => <span key={h} role="columnheader" className="text-center text-xs font-medium text-muted-foreground">{h}</span>)}
              {!phone && <span role="columnheader" className="text-center text-xs font-medium text-muted-foreground">Pekan</span>}
            </div>
            {weeks.map((w, i) => {
              const counted = w.filter((d): d is RDay => !!d && d.kind !== 'off' && d.kind !== 'later' && (d.date < today || d.kind === 'lengkap'))
              const full = counted.filter((d) => d.kind === 'lengkap').length
              return (
                <div key={i} role="row" className={COLS}>
                  {w.map((d, j) => !d ? <span key={j} role="presentation" /> : (
                    <DayCell key={d.date} d={d} loading={!ready} selected={d.date === selected} today={d.date === today} phone={phone}
                      dim={!!sorot && !MATCH[sorot](d)} refFn={(el) => { if (el) cells.current.set(d.date, el); else cells.current.delete(d.date) }}
                      onPick={() => pick(d.date)} onKey={(e) => onKey(e, d.date)} />
                  ))}
                  {!phone && (
                    <span role="rowheader" aria-label={ready && counted.length ? `Pekan: ${full} dari ${counted.length} lengkap` : 'Pekan'} className="flex items-center justify-center text-center text-xs text-muted-foreground">
                      {ready && counted.length ? `${full} dari ${counted.length}` : ''}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
          <Legend lb={ready?.lb !== 'none'} phone={phone} />
        </section>

        <section ref={detail} aria-label={`Detail ${day ? longDate(day.date) : ''}`} className="flex flex-col gap-4 rounded-lg border bg-card p-4 lg:sticky lg:top-20">
          {day && <DayDetail d={day} ready={!!ready && !empty} lbOn={ready?.lb !== 'none'} onMove={(n) => pick(addDays(day.date, n))} canNext={addDays(day.date, 1) <= today} />}
        </section>
      </div>
    </div>
  )
}

function DayCell({ d, loading, selected, today, phone, dim, refFn, onPick, onKey }: {
  d: RDay; loading: boolean; selected: boolean; today: boolean; phone: boolean; dim: boolean
  refFn: (el: HTMLElement | null) => void; onPick: () => void; onKey: (e: KeyboardEvent) => void
}) {
  const I = ICON[d.kind]
  const marks = Object.entries(d.marks) as [string, Mark][]
  return (
    <div ref={refFn} role="gridcell" aria-label={loading ? `${d.name.split('.')[0]}. Memuat.` : d.name} aria-selected={selected} aria-current={today ? 'date' : undefined}
      tabIndex={selected ? 0 : -1} onClick={onPick} onKeyDown={onKey} {...(dim && { 'data-dim': '' })}
      className={cn('flex min-h-[52px] cursor-pointer flex-col gap-1 rounded-md border p-1 text-left transition-opacity duration-fade md:min-h-[76px] md:p-2',
        today && 'ring-2 ring-inset ring-primary', dim && 'opacity-35', !loading && d.kind === 'off' && 'bg-muted')}>
      <span className="flex items-center justify-between">
        <span className={cn('grid size-6 place-items-center rounded-full text-xs font-semibold tabular-nums transition-colors duration-fade', selected && 'bg-primary text-primary-foreground animate-in zoom-in-75 duration-state ease-spring')}>{Number(d.date.slice(8))}</span>
        {!loading && <I.icon className={cn('size-3.5', I.ink)} aria-hidden />}
      </span>
      {!phone && !loading && d.word && !(weekday(d.date) >= 5 && !d.word.startsWith('Libur')) && <span className="truncate text-xs text-muted-foreground" title={d.word}>{d.word}</span>}
      <span className="mt-auto flex gap-0.5" aria-hidden>
        {marks.map(([k, m]) => <span key={k} style={{ transitionDelay: `${Math.min(Number(d.date.slice(8)) * 12, 400)}ms` }}
          className={cn('h-1 flex-1 rounded-full transition-colors duration-enter ease-out', loading ? 'animate-pulse bg-muted' : d.kind === 'later' ? 'bg-border' : MARK[m])} />)}
      </span>
    </div>
  )
}

function Legend({ lb, phone }: { lb: boolean; phone: boolean }) {
  const body = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {(['lengkap', 'belum', 'tindakan', 'off'] as const).map((k) => { const I = ICON[k]; return <span key={k} className="flex items-center gap-1"><I.icon className={cn('size-3.5', I.ink)} aria-hidden />{KIND_LABEL[k]}</span> })}
      <span>Garis: Masuk, Log harian{lb ? ', Logbook' : ''}, Pulang</span>
    </div>
  )
  return phone ? <details><summary className="cursor-pointer text-xs font-medium">Arti tanda</summary><div className="pt-2">{body}</div></details> : body
}

const Line = ({ k, v }: { k: string; v: ReactNode }) => <><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></>

function DayDetail({ d, ready, lbOn, onMove, canNext }: { d: RDay; ready: boolean; lbOn: boolean; onMove: (n: number) => void; canNext: boolean }) {
  const due = Object.values(d.marks).filter((m) => m !== 'unknown' && m !== 'excused')
  const I = ICON[d.kind]
  if (!ready) return (<>
    <h2 className="text-base font-semibold">{longDate(d.date)}</h2>
    <Skeleton className="h-4 w-1/2" /><Skeleton className="h-16 w-full" /><Skeleton className="h-24 w-full" />
  </>)
  const unknown = (what: string) => <p className="text-label text-muted-foreground">{what} tidak diketahui. Sumbernya belum dimuat atau belum terhubung.</p>
  return (<>
    <div className="flex items-start gap-2">
      <div className="flex-1">
        <h2 className="text-base font-semibold">{longDate(d.date)}</h2>
        {ready && <p className={cn('flex items-center gap-1 text-sm', I.ink)}><I.icon className="size-4" aria-hidden />{KIND_LABEL[d.kind]}{d.kind !== 'off' && d.kind !== 'later' ? ` · ${due.filter((m) => m === 'done').length} dari ${due.length} tugas` : ''}</p>}
      </div>
      <Button variant="ghost" size="icon" aria-label="Hari sebelumnya" onClick={() => onMove(-1)}><ChevronLeft aria-hidden /></Button>
      <Button variant="ghost" size="icon" aria-label="Hari berikutnya" disabled={!canNext} onClick={() => onMove(1)}><ChevronRight aria-hidden /></Button>
    </div>
    <div className="flex flex-col gap-2">
      <h3 className="text-xs font-semibold text-muted-foreground">Absen · Shelia</h3>
      {d.marks.masuk === 'unknown' ? unknown('Absen') : d.sessions.length ? d.sessions.map((s, i) => (
        <dl key={i} className="grid grid-cols-[96px_1fr] gap-y-1 text-label">
          <Line k="Shift" v={s.shift?.name || '-'} />
          <Line k="Masuk" v={<>{hm(s.check_in?.check_in_time)}{bucketOf(s.status, s.check_in?.status) === 'terlambat' && <span className="ml-2 text-warning-ink">Terlambat</span>}</>} />
          <Line k="Pulang" v={hm(s.check_out?.check_out_time)} />
          <Line k="Status" v={BUCKET[bucketOf(s.status, s.check_in?.status)].label} />
        </dl>
      )) : <p className="text-label text-muted-foreground">Tidak ada sesi.</p>}
      {d.missedOut && (
        <div className="flex flex-wrap items-center gap-2 rounded-md bg-destructive/10 px-3 py-2 text-label text-destructive-ink">
          <span className="flex-1">Belum check-out. Ajukan koreksi lewat aplikasi Shelia atau HR.</span>
          <Button size="sm" variant="outline" onClick={() => copy(outText(d))}>Salin teks</Button>
        </div>
      )}
    </div>
    <div className="flex flex-col gap-2">
      <h3 className="text-xs font-semibold text-muted-foreground">Log harian · MagangHub</h3>
      {d.marks.log === 'unknown' ? unknown('Log') : d.log ? (<>
        <p className="text-label">{d.marks.log === 'rejected' ? <span className="text-destructive-ink">Ditolak</span> : d.log.state === 'APPROVED' || d.log.status === 'APPROVED' ? 'Disetujui' : 'Menunggu review'}{d.log.created_at ? ` · Terkirim ${hm(d.log.created_at.replace('T', ' '))}` : ''}</p>
        {([['Aktivitas', d.log.activity_log], ['Pembelajaran', d.log.lesson_learned], ['Kendala', d.log.obstacles]] as const).map(([k, v]) => (
          <div key={k} className="flex flex-col gap-1">
            <div className="flex items-center justify-between"><span className="text-xs font-medium text-muted-foreground">{k}</span>
              <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" aria-label={`Salin ${k}`} onClick={() => copy(v ?? '')}>Salin</Button></div>
            <p className="line-clamp-3 whitespace-pre-line break-words text-label">{v || '-'}</p>
          </div>
        ))}
        {d.marks.log === 'rejected' && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => copy(logText(d.log!))}>Salin semua</Button>
            <a href={MH_SITE} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: 'sm', variant: 'outline' })}>Buka MagangHub</a>
          </div>
        )}
      </>) : <p className="text-label text-muted-foreground">{d.kind === 'today' ? <>Belum ada log. <Link to="/" className="font-medium text-primary-ink underline underline-offset-2">Isi di Hari ini</Link></> : 'Tidak ada log.'}</p>}
    </div>
    {lbOn && (
      <div className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold text-muted-foreground">Logbook</h3>
        {d.marks.logbook === 'unknown' ? unknown('Logbook') : d.lb ? (
          <dl className="grid grid-cols-[96px_1fr] gap-y-1 text-label">
            <Line k="Review" v={d.lb.review || '-'} />
            <Line k="Jam" v={`${d.lb.start} sampai ${d.lb.end}`} />
            {d.log && d.lb.activities.trim() === (d.log.activity_log ?? '').trim() && <Line k="Isi" v="Sama dengan log harian" />}
          </dl>
        ) : <p className="text-label text-muted-foreground">Tidak ada baris Logbook.</p>}
      </div>
    )}
  </>)
}
