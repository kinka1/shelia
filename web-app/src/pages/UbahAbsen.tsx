import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useSession } from '@/features/session/SessionProvider'
import { EditSheet } from '@/features/ubah-absen/EditSheet'
import { CHIPS, chipOf, clock, dayLabel, tagOf, type Chip } from '@/features/ubah-absen/model'
import { Tag } from '@/features/ubah-absen/Tag'
import { useHeldSave, type Job } from '@/features/ubah-absen/useHeldSave'
import { editCheckIn, listAttendance, type AdminRow } from '@/lib/adminAttendance'
import { todayWIB } from '@/lib/dailyLog'
import { ApiError, errorText } from '@/lib/shelia'
import { useMedia } from '@/lib/useMedia'
import { cn } from '@/lib/utils'

const failText = (e: unknown, fallback: string) => (e instanceof ApiError ? errorText(e) : fallback)
const Alert = ({ text }: { text: string }) => (
  <div role="alert" className="whitespace-pre-line rounded-md bg-destructive/10 px-3 py-2 text-label text-destructive-ink">{text}</div>
)
const shift = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10)
const nowClock = () => clock(`${todayWIB()} ${new Date(Date.now() + 7 * 3600_000).toISOString().slice(11, 16)}`)

// Edits made in this browser: "Diubah HH.MM oleh Anda" (today only) and the "Terakhir diubah" names.
const EDITED = 'ubahAbsen.edited', RECENT = 'ubahAbsen.recent'
const readJson = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') ?? d } catch { return d } }
const editedToday = (): Record<string, string> => { const e = readJson(EDITED, { day: '', ids: {} as Record<string, string> }); return e.day === todayWIB() ? e.ids : {} }

const Seg = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick}
    className="h-8 rounded-md px-3 text-label text-muted-foreground aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-foreground">{children}</button>
)

export default function UbahAbsen() {
  const { superadmin, accessFailed, retryAccess, employee } = useSession()
  const admin = !!superadmin
  const phone = useMedia('(max-width: 767px)')
  const [params, setParams] = useSearchParams()
  const today = todayWIB()
  const tanggal = params.get('tanggal') || today
  const week = params.get('rentang') === '7'
  const q = params.get('q') ?? ''
  const chip = (CHIPS.find(([c]) => c === params.get('status'))?.[0] ?? 'semua') as Chip
  const from = week ? shift(tanggal, -6) : tanggal
  const set = (p: Record<string, string | null>) => setParams((cur) => {
    const n = new URLSearchParams(cur)
    for (const [k, v] of Object.entries(p)) { if (v) n.set(k, v); else n.delete(k) }
    return n
  }, { replace: true })

  const [rows, setRows] = useState<AdminRow[] | null>(null)
  const [total, setTotal] = useState(0)
  const [rowsFor, setRowsFor] = useState('') // the range and search the shown rows belong to
  const [updated, setUpdated] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<AdminRow | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({}) // refusals, per row
  const [edited, setEdited] = useState(editedToday)
  const [recent, setRecent] = useState<string[]>(() => readJson(RECENT, []))
  const latest = useRef(0)
  const search = useRef<HTMLInputElement>(null)
  const key = `${from}|${tanggal}|${q}`

  const load = useCallback(async (a: string, b: string, s: string) => {
    const n = ++latest.current
    try {
      const r = await listAttendance(a, b, s)
      if (n === latest.current) { setRows(r.rows); setTotal(r.total); setRowsFor(`${a}|${b}|${s}`); setError(''); setUpdated(nowClock()) }
    } catch (e) {
      if (n === latest.current) { setRows([]); setTotal(0); setRowsFor(`${a}|${b}|${s}`); setError(failText(e, 'Gagal memuat absen.')) }
    }
  }, [])
  useEffect(() => {
    if (!admin) return
    const t = setTimeout(() => load(from, tanggal, q), q ? 300 : 0)
    return () => clearTimeout(t)
  }, [admin, from, tanggal, q, load])
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== '/' || (e.target as HTMLElement)?.matches?.('input, textarea')) return
      e.preventDefault(); search.current?.focus()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const onResult = useCallback((job: Job, err: unknown | null) => {
    if (err) {
      const code = err instanceof ApiError ? err.code : 'NETWORK'
      // No answer: the write may have reached Shelia, so it is not called a failure.
      const text = code === 'NETWORK' ? 'Hasil belum pasti. Muat ulang daftar untuk memeriksa.'
        : code === 'ERR-HR-043' ? 'Absen Anda tidak bisa diubah di sini.' : failText(err, 'Gagal mengubah absen.')
      setNotes((n) => ({ ...n, [job.id]: text }))
      toast.error(`Absen ${job.name} belum diubah`)
      return
    }
    setRows((rs) => rs && rs.map((r) => (r.id === job.id ? { ...r, checkIn: job.at, status: job.status } : r))) // in place: the row does not jump
    const ids = { ...editedToday(), [job.id]: nowClock() }
    localStorage.setItem(EDITED, JSON.stringify({ day: todayWIB(), ids }))
    const names = [job.name, ...readJson<string[]>(RECENT, []).filter((x) => x !== job.name)].slice(0, 3)
    localStorage.setItem(RECENT, JSON.stringify(names))
    setEdited(ids); setRecent(names); setNotes((n) => { const { [job.id]: _, ...rest } = n; return rest })
    toast.success(`Absen ${job.name} diubah`)
  }, [])
  const { held, hold } = useHeldSave((job) => editCheckIn(job.id, job.at, job.status), onResult)

  if (accessFailed) return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-[-0.02em]">Ubah Absen</h1>
      <Alert text="Belum bisa memeriksa akses admin. Periksa koneksi, lalu coba lagi." />
      <Button variant="outline" onClick={retryAccess}>Coba lagi</Button>
    </div>
  )
  if (superadmin === null) return null
  if (!admin) return <Navigate to="/" replace />

  // Rows from a previous range or search stay visible while the new list loads, but cannot be edited.
  const stale = rowsFor !== key
  const all = rows ?? []
  const count = (c: Chip) => (c === 'semua' ? all.length : all.filter((r) => chipOf(r) === c).length)
  const shown = all.filter((r) => chip === 'semua' || chipOf(r) === chip).sort((a, b) => (week ? b.date.localeCompare(a.date) : 0) || a.name.localeCompare(b.name))
  const lockOf = (r: AdminRow) => (r.hrOpen ? 'Direview HR' : employee?.nik && r.nik === employee.nik ? 'Absen Anda' : '')
  const note = (r: AdminRow) => {
    if (held.has(r.id)) return <span className="text-muted-foreground">Menyimpan dalam 10 dtk</span>
    if (notes[r.id]) return (
      <span className="flex flex-wrap items-center gap-2 text-destructive-ink">{notes[r.id]}
        <Button size="sm" variant="link" className="h-auto p-0" onClick={() => setEditing(r)}>Ubah lagi</Button></span>
    )
    const lock = lockOf(r)
    if (lock) return <span className="text-muted-foreground">{lock}</span>
    return edited[r.id] ? <span className="text-muted-foreground">Diubah {edited[r.id]} oleh Anda</span> : null
  }
  const ubah = (r: AdminRow) => {
    const lock = lockOf(r)
    return (
      <Button size="sm" variant="outline" aria-label={`Ubah absen ${r.name}`} disabled={stale || held.has(r.id) || !!lock} title={lock || undefined} onClick={() => setEditing(r)}>Ubah</Button>
    )
  }
  const tag = (r: AdminRow) => { const t = tagOf(r); return <Tag tone={t.tone} label={t.label} locked={!!lockOf(r)} /> }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.02em]">Ubah Absen</h1>
          <p className="text-label text-muted-foreground">Khusus Superadmin. Perubahan langsung tercatat di Shelia.</p>
        </div>
        {updated && <p className="text-label tabular-nums text-muted-foreground">Diperbarui {updated}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input ref={search} type="search" aria-label="Cari nama" placeholder="Cari nama  /" className="w-full sm:max-w-64"
          value={q} onChange={(e) => set({ q: e.target.value || null })} />
        <div role="group" aria-label="Tanggal cepat" className="inline-flex gap-0.5 rounded-lg bg-muted p-1">
          <Seg on={!week && tanggal === today} onClick={() => set({ tanggal: null, rentang: null })}>Hari ini</Seg>
          <Seg on={!week && tanggal === shift(today, -1)} onClick={() => set({ tanggal: shift(today, -1), rentang: null })}>Kemarin</Seg>
          <Seg on={week} onClick={() => set({ rentang: week ? null : '7' })}>7 hari</Seg>
        </div>
        <Input type="date" aria-label="Tanggal" className="w-40" value={tanggal} max={today}
          onChange={(e) => set({ tanggal: e.target.value && e.target.value !== today ? e.target.value : null })} />
      </div>
      <div role="group" aria-label="Status" className="flex flex-wrap gap-1.5">
        {CHIPS.map(([c, label]) => (
          <button key={c} type="button" aria-pressed={chip === c} onClick={() => set({ status: c === 'semua' ? null : c })}
            className={cn('h-8 rounded-full border px-3 text-label', chip === c ? 'border-foreground bg-foreground text-background' : 'text-muted-foreground')}>
            {label} <span className="tabular-nums">{count(c)}</span>
          </button>
        ))}
      </div>
      {recent.length > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">Terakhir diubah:
          {recent.map((n) => <Button key={n} variant="link" className="h-auto p-0 text-label" aria-label={`Cari ${n}`} onClick={() => set({ q: n })}>{n}</Button>)}
        </p>
      )}

      {stale && rows && <div className="h-0.5 overflow-hidden rounded bg-muted"><div className="h-full w-1/3 animate-pulse bg-primary" /></div>}
      {error && <Alert text={error} />}
      {rows && !stale && total > rows.length && (
        <p className="text-sm text-warning-ink">Menampilkan {rows.length} dari {total}. Persempit dengan pencarian nama.</p>
      )}
      {rows && !error && !stale && all.length === 0 && <p className="text-sm text-muted-foreground">Tidak ada absen di tanggal ini.</p>}
      {rows && all.length > 0 && shown.length === 0 && (
        <p className="text-sm text-muted-foreground">Tidak ada yang cocok. <Button variant="link" className="h-auto p-0" onClick={() => set({ status: null, q: null })}>Hapus filter</Button></p>
      )}

      {shown.length > 0 && (phone ? (
        <ul className="flex flex-col divide-y rounded-lg border bg-card">
          {shown.map((r) => (
            <li key={r.id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.name}</p>
                <p className="text-label tabular-nums text-muted-foreground">{week && `${dayLabel(r.date)} · `}{clock(r.checkIn) || 'Belum masuk'} · {clock(r.checkOut) || 'Belum pulang'}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-label">{tag(r)}{note(r)}</div>
              </div>
              {ubah(r)}
            </li>
          ))}
        </ul>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>{week && <TableHead>Tanggal</TableHead>}<TableHead>Masuk</TableHead><TableHead>Pulang</TableHead>
              <TableHead>Status</TableHead><TableHead>Catatan</TableHead><TableHead><span className="sr-only">Aksi</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                {week && <TableCell className="tabular-nums">{dayLabel(r.date)}</TableCell>}
                <TableCell className={cn('tabular-nums', !r.checkIn && 'text-muted-foreground')}>{clock(r.checkIn) || 'Belum masuk'}</TableCell>
                <TableCell className={cn('tabular-nums', !r.checkOut && 'text-muted-foreground')}>{clock(r.checkOut) || 'Belum pulang'}</TableCell>
                <TableCell>{tag(r)}</TableCell>
                <TableCell className="text-label">{note(r)}</TableCell>
                <TableCell className="text-right">{ubah(r)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ))}

      {editing && (
        <EditSheet key={editing.id} row={editing} now={new Date()} onClose={() => setEditing(null)}
          onSave={(at, status) => {
            setNotes((n) => { const { [editing.id]: _, ...rest } = n; return rest })
            hold({ id: editing.id, name: editing.name, at, status }); setEditing(null)
          }} />
      )}
    </div>
  )
}
