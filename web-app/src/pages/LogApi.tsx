import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LogDetail } from '@/features/log/LogDetail'
import { LogList } from '@/features/log/LogList'
import { useNow } from '@/features/today/useNow'
import { causeOf, clearLog, groupActions, isBad, useApiLog, type LogEntry, type Source } from '@/lib/apiLog'
import { useMedia } from '@/lib/useMedia'
import { cn } from '@/lib/utils'

const SOURCES: ['all' | Source, string][] = [['all', 'Semua'], ['shelia', 'Shelia'], ['maganghub', 'MagangHub'], ['logbook', 'Logbook']]
const hay = (e: LogEntry) => {
  const b = (e.resBody && typeof e.resBody === 'object' ? e.resBody : {}) as { message?: unknown; error_code?: unknown }
  return [e.action, e.title, e.path, String(e.status ?? ''), String(b.error_code ?? ''), String(b.message ?? ''), causeOf(e)].join(' ').toLowerCase()
}

/** Log API: every call of this tab, for debugging. Nothing moves under the reader. */
export default function LogApi() {
  const all = useApiLog()
  const now = useNow(1000)
  const phone = useMedia('(max-width: 767px)')
  const [source, setSource] = useState<'all' | Source>('all')
  const [onlyBad, setOnlyBad] = useState(false)
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<number | undefined>()
  const [manual, setManual] = useState(false) // the reader chose a call: new calls wait behind the pill
  const [seenId, setSeenId] = useState(0)
  const [view, setView] = useState<'list' | 'detail'>('list')
  const openState = useRef(new Map<string, boolean>())
  const [, rerender] = useState(0)
  const search = useRef<HTMLInputElement>(null)
  const listTop = useRef<HTMLDivElement>(null)
  const listScroll = useRef(0)

  // The first pick: the newest failed call, else the newest call. After that it never changes by itself.
  useEffect(() => {
    if (picked !== undefined || !all.length) return
    setPicked((all.find(isBad) ?? all[0]).id)
    setSeenId(Math.max(...all.map((e) => e.id)))
  }, [all, picked])
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== '/' || (e.target as HTMLElement)?.matches?.('input, textarea')) return
      e.preventDefault(); search.current?.focus()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const needle = q.trim().toLowerCase()
  const inSource = all.filter((e) => source === 'all' || e.source === source)
  // After a manual pick, new calls wait behind the pill, so nothing moves above the reader; known calls still update.
  const shown = inSource.filter((e) => (!manual || e.id <= seenId) && (!onlyBad || isBad(e)) && (!needle || hay(e).includes(needle)))
  const cards = groupActions(shown)
  // Open or folded is decided once per card (failed, running or newest at that moment) and then kept.
  cards.forEach((c, i) => { if (!openState.current.has(c.key)) openState.current.set(c.key, c.bad || c.pending || i === 0) })
  const toggle = (k: string) => { openState.current.set(k, !openState.current.get(k)); rerender((n) => n + 1) }
  const failed = all.filter(isBad).length
  const failedHere = inSource.filter(isBad).length
  const filtered = source !== 'all' || onlyBad || !!needle
  const selected = all.find((e) => e.id === picked)
  const before = selected ? all.filter((e) => e.at < selected.at || (e.at === selected.at && e.id < selected.id)).slice(0, 3) : []
  const fresh = manual ? all.filter((e) => e.id > seenId).length : 0

  function pick(id: number) {
    setPicked(id); setManual(true); setSeenId((s) => Math.max(s, ...all.map((e) => e.id)))
    if (phone) { listScroll.current = window.scrollY; setView('detail'); (document.scrollingElement ?? document.documentElement).scrollTop = 0 }
  }
  function bersihkan() {
    const undo = clearLog()
    setPicked(undefined); setManual(false)
    toast('Log dibersihkan', { duration: 10_000, action: { label: 'Batalkan', onClick: undo } })
  }
  const clearFilters = () => { setSource('all'); setOnlyBad(false); setQ('') }

  const detail = (
    <section aria-label="Detail panggilan" className="flex flex-col gap-3 rounded-lg border bg-card p-4 lg:sticky lg:top-20">
      {phone && <Button variant="ghost" className="self-start" onClick={() => { setView('list'); requestAnimationFrame(() => { (document.scrollingElement ?? document.documentElement).scrollTop = listScroll.current }) }}><ArrowLeft aria-hidden />Kembali ke daftar</Button>}
      {selected ? <LogDetail entry={selected} before={before} now={now} />
        : picked !== undefined ? (
          <div className="flex flex-col gap-2 text-sm">
            <p>Panggilan ini tidak ada di daftar.</p>
            {all[0] && <Button variant="outline" className="self-start" onClick={() => pick(all[0].id)}>Pilih yang terbaru</Button>}
          </div>
        ) : <p className="text-sm text-muted-foreground">Pilih panggilan di daftar.</p>}
    </section>
  )

  if (phone && view === 'detail') return detail

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">Log API</h1>
          <p className="text-label text-muted-foreground">{all.length} panggilan di tab ini, {failed} gagal</p>
        </div>
        <Button variant="outline" disabled={!all.length} onClick={bersihkan}>Bersihkan</Button>
      </div>

      {!all.length ? (
        <p className="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">Belum ada panggilan di tab ini. Buka Hari ini, lalu kembali ke sini.</p>
      ) : (<>
        <div className="flex flex-wrap items-center gap-2">
          <Input ref={search} type="search" aria-label="Cari" placeholder="Cari aksi, kode atau pesan  /" className="w-full sm:max-w-72" value={q} onChange={(e) => setQ(e.target.value)} />
          <div role="group" aria-label="Sumber" className="inline-flex h-9 gap-0.5 rounded-lg bg-muted p-1">
            {SOURCES.map(([v, label]) => (
              <button key={v} type="button" aria-pressed={source === v} onClick={() => setSource(v)}
                className="rounded-md px-3 text-label text-muted-foreground aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-foreground">{label}</button>
            ))}
          </div>
          <button type="button" aria-pressed={onlyBad} onClick={() => setOnlyBad(!onlyBad)}
            className={cn('h-9 rounded-md border px-3 text-label', onlyBad && 'border-destructive bg-destructive/10 text-destructive-ink')}>Hanya gagal {failedHere}</button>
        </div>
        <p aria-live="polite" className="text-label text-muted-foreground">
          {filtered && <>{shown.length} dari {all.length} panggilan <Button variant="link" className="h-auto p-0" onClick={clearFilters}>Hapus filter</Button></>}
        </p>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div ref={listTop} className="flex min-w-0 flex-col gap-2">
            {fresh > 0 && (
              <Button variant="outline" size="sm" className="self-center" onClick={() => { setSeenId(Math.max(...all.map((e) => e.id))); listTop.current?.scrollIntoView?.({ block: 'start' }) }}>
                {fresh} panggilan baru
              </Button>
            )}
            {cards.length ? (
              <LogList cards={cards} open={(k) => !!openState.current.get(k)} onToggle={toggle} selectedId={picked} onSelect={pick} onlyBad={onlyBad} now={now} />
            ) : (
              <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">Tidak ada yang cocok. <Button variant="link" className="h-auto p-0" onClick={clearFilters}>Hapus filter</Button></p>
            )}
          </div>
          {!phone && detail}
        </div>
      </>)}
    </div>
  )
}
