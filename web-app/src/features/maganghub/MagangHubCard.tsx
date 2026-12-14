import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { fmtDate } from './mhFormat'
import { MIN_CHARS, fetchMyToday, fieldState, remainingFields, todayWIB } from '@/lib/dailyLog'
import { extError, extSend, sendBody, useExtension } from '@/lib/extension'
import { toast } from 'sonner'
import { StatusPill } from '@/features/shelia/Sessions'
import { LocationPicker, OFFICE, jitter } from './LocationPicker'
import { MhConnect, MhConnectPanel } from './MhConnect'
import { GenerateLog } from './GenerateLog'
import { useMhToken } from './useMhToken'
import { useLogbook } from './useLogbook'
import { LogbookRow } from './LogbookRow'
import { onSignedOut } from '@/lib/maganghub'

const FIELDS = [
  ['activity_log', 'Aktivitas'],
  ['lesson_learned', 'Pembelajaran'],
  ['obstacles', 'Kendala'],
] as const
type Key = (typeof FIELDS)[number][0]

// [kunci tint StatusPill, label]
const CONN = {
  ok: ['closed', 'Terhubung'],
  none: ['', 'Belum terhubung'],
  expired: ['late', 'Kedaluwarsa'],
} as const

const LABEL = 'text-xs font-semibold text-muted-foreground'
const READ_ONLY = 'bg-muted text-muted-foreground'

// Today's unsent texts and location, kept in this browser so closing the tab loses nothing.
// Tied to the date, so yesterday's draft never fills today's log; removed once sent.
const DRAFT = 'maganghub.draft'
type Draft = { date: string; v: Record<Key, string>; point: typeof OFFICE }
function readDraft(date: string): Draft | null {
  try { const d = JSON.parse(localStorage.getItem(DRAFT) || 'null'); return d?.date === date ? d : null } catch { return null }
}

const CHECK_FAILED = 'Belum bisa memastikan log hari ini, jadi Phoenix belum mengirim. Ini mencegah log ganda.'
const MH_SAFE = 'MagangHub belum menerima log. Belum ada log hari ini di MagangHub, jadi aman dikirim ulang.'

const hhmm = (d: Date) => d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':')

type LbReport = { connected: boolean; sent: boolean; error: boolean; checking?: boolean }
export function MagangHubCard({ onSentAt, onConnected, onLogbook, visible = true, reloadKey = 0, offline = false }: {
  onSentAt?: (sentAt: string | null) => void; onConnected?: (ok: boolean) => void; onLogbook?: (s: LbReport) => void
  /** False while its panel is hidden: the map redraws when it shows again. */
  visible?: boolean
  /** Changes when Hari ini reloads the day: check today's log and the Logbook again. */
  reloadKey?: number
  offline?: boolean
}) {
  const mh = useMhToken()
  // The page's status card shows the same connection, so it hears about every change.
  useEffect(() => { onConnected?.(mh.status === 'ok') }, [mh.status, onConnected])
  // Locked to the day the card opened for, like MagangHub's own form. A new day gets a new card (the page keys it by date).
  const [date] = useState(todayWIB)
  const lb = useLogbook(date)
  // The status card counts the logbook only while it is connected in this browser.
  useEffect(() => { onLogbook?.({ connected: !!lb.auth, sent: lb.status === 'sent', error: lb.status === 'error', checking: lb.status === 'checking' }) }, [lb.auth, lb.status, onLogbook])
  const [draft] = useState(() => readDraft(date))
  const [v, setV] = useState<Record<Key, string>>(draft?.v ?? { activity_log: '', lesson_learned: '', obstacles: '' })
  const [sentAt, setSentAt] = useState<string | null>(null)
  const [sentActivity, setSentActivity] = useState('') // today's Aktivitas on MagangHub, for Kirim ke Logbook
  const [point, setPoint] = useState(draft?.point ?? OFFICE)
  // What is shown on the map and sent: 1-5 m off the chosen point, re-rolled whenever the point changes.
  const at = useMemo(() => jitter(point), [point.lat, point.lng])
  useEffect(() => {
    if (sentAt) return
    const blank = !v.activity_log && !v.lesson_learned && !v.obstacles && point.lat === OFFICE.lat && point.lng === OFFICE.lng
    try { if (blank) localStorage.removeItem(DRAFT); else localStorage.setItem(DRAFT, JSON.stringify({ date, v, point })) } catch { /* storage blocked */ }
  }, [date, v, point, sentAt])
  const [confirming, setConfirming] = useState(false)
  const ext = useExtension()
  const [sending, setSending] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [generating, setGenerating] = useState(false) // fields read-only so a Generate can't overwrite typing
  const [sendErr, setSendErr] = useState('')
  const [lbNote, setLbNote] = useState('') // the logbook's result when MagangHub failed
  const [prog, setProg] = useState<{ mh: string; lb: string } | null>(null) // per destination, while both are sending
  const lbWill = lb.status === 'open' // this send also adds today's logbook row

  // One log per day: sending stays locked until MagangHub confirms today has none.
  const [today, setToday] = useState<'checking' | 'ok' | 'error'>('checking')
  const seq = useRef(0)
  async function check(d = date) {
    const id = ++seq.current
    const r = await fetchMyToday(d)
    if (id !== seq.current) return r // ada pengecekan yang lebih baru: jawaban lama dibuang
    if (r && 'error' in r) { setToday('error'); return r }
    setToday('ok')
    setSentAt(r?.sentAt ?? null)
    setSentActivity(r?.activity ?? '')
    if (d === todayWIB()) onSentAt?.(r?.sentAt ?? null)
    return r
  }
  useEffect(() => { void check() }, [date]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (reloadKey) { void check(); lb.recheck() } }, [reloadKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const left = remainingFields(v)
  const BLANK_V = { activity_log: '', lesson_learned: '', obstacles: '' }
  // Keluar dari MagangHub (account menu) empties the form, like the old card button did.
  useEffect(() => onSignedOut('maganghub', () => { setV(BLANK_V); setPoint(OFFICE) }), []) // eslint-disable-line react-hooks/exhaustive-deps
  const empty = !v.activity_log && !v.lesson_learned && !v.obstacles && point.lat === OFFICE.lat && point.lng === OFFICE.lng
  // No confirm dialog: Batalkan in the toast undoes it.
  function clearForm() {
    const before = { v, point }
    setV(BLANK_V); setPoint(OFFICE)
    toast('Form dikosongkan', { duration: 10_000, action: { label: 'Batalkan', onClick: () => { setV(before.v); setPoint(before.point) } } })
  }
  // The token is what proves this is your MagangHub account, so no token, no send.
  const canSend = !!ext.version && mh.status === 'ok'
  const [connKey, connLabel] = CONN[mh.status]

  // Kirim log only opens the confirmation; the extension sends from MagangHub's own page.
  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!left && canSend && today === 'ok' && !sentAt) { setSendErr(''); setLbNote(''); setConfirming(true) }
  }

  // With the extension: one click, sent from a MagangHub tab it manages.
  async function sendViaExtension() {
    if (sending) return
    setSending(true); setSendErr(''); setLbNote('')
    // Checked again right before sending: a log sent from another tab or device meanwhile stops it.
    const now = await check()
    if (now && 'sentAt' in now) { setSending(false); setConfirming(false); toast.info('Log hari ini sudah terkirim, tidak dikirim lagi.'); return }
    if (now && 'error' in now) { setSending(false); setSendErr(CHECK_FAILED); return }
    // Both start together, so the logbook never delays MagangHub. The logbook send (a check, then a save) ends
    // within 40 s; until then the dialog shows each destination, so a MagangHub success is visible at once.
    // ponytail: if MagangHub fails after the logbook saved and Aktivitas is edited, the logbook keeps the first text.
    if (lbWill) setProg({ mh: 'Mengirim…', lb: 'Mengirim…' })
    const lbRun = lbWill
      ? lb.send(v.activity_log).then((l) => { setProg((p) => p && { ...p, lb: 'ok' in l ? 'Terkirim' : `Gagal, ${l.error}` }); return l })
      : Promise.resolve(null)
    const r = await extSend(sendBody({ date, ...v, latitude: at.lat, longitude: at.lng }))
    setProg((p) => p && { ...p, mh: 'ok' in r && r.ok ? 'Terkirim' : 'Gagal' })
    const l = await lbRun
    setSending(false); setProg(null)
    if ('ok' in r && r.ok) {
      try { localStorage.removeItem(DRAFT) } catch { /* storage blocked */ }
      setConfirming(false)
      if (!l) toast.success('Log harian terkirim ke MagangHub')
      else if ('ok' in l) toast.success('Log terkirim ke MagangHub dan Logbook')
      else toast.warning(`Log terkirim ke MagangHub. Logbook gagal: ${l.error}`) // retry from the Terkirim view
      void check(); return
    }
    setSendErr(extError(r))
    if (l) setLbNote('ok' in l ? 'Logbook: sudah terisi' : `Logbook: gagal, ${l.error}`)
  }

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold">Log harian</h2>
        <span className="flex-1" />
        <StatusPill status={connKey} label={connLabel} />
        {canSend && <MhConnect installed onRefresh={mh.refresh} onBusy={setRefreshing} />}
      </div>
      {/* While Perbarui token runs the card is greyed and can't be clicked (unlocks on success or failure). */}
      <div inert={refreshing} aria-busy={refreshing || undefined} className={refreshing ? 'pointer-events-none select-none opacity-50 transition-opacity' : 'transition-opacity'}>
      {sentAt ? (
        <>
        <div className="mt-1 flex items-center gap-2 text-label">
          <CheckCircle2 className="size-4 shrink-0 text-success-ink" aria-hidden />
          <span>Terkirim {sentAt}</span>
        </div>
        {/* Only for a connected logbook: people without one see the same sent view as before. */}
        {lb.status !== 'none' && <div className="mt-3"><LogbookRow lb={lb} sendText={sentActivity} /></div>}
        </>
      ) : ext.version === undefined ? (
        <p className="mt-3 text-label text-muted-foreground">Memeriksa ekstensi…</p>
      ) : (<>
      {/* Not connected: the connect step sits above the form, so the draft stays in view. */}
      {!canSend && <MhConnectPanel installed={!!ext.version} expired={mh.status === 'expired'} onRefresh={mh.refresh} />}
      {canSend && mh.expiry && <p className="mb-3 mt-0.5 text-label text-muted-foreground">MagangHub · token berlaku sampai {hhmm(mh.expiry)}</p>}
      {confirming && (
        <section role="region" aria-label="Periksa sebelum kirim" className="mt-3 flex flex-col gap-3">
          <p className="text-label text-muted-foreground">Log dikirim dari halaman MagangHub di browser Anda, bukan dari server ini. Setelah terkirim, tidak bisa dibatalkan dari sini.</p>
          <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Tanggal</dt><dd>{fmtDate(date)}</dd>
            <dt className="text-muted-foreground">Kehadiran</dt><dd>Hadir</dd>
            <dt className="text-muted-foreground">Titik</dt><dd className="break-all tabular-nums">{at.lat}, {at.lng}</dd>
            {lbWill && <><dt className="text-muted-foreground">Logbook</dt><dd>Aktivitas, 08:00 sampai 17:00</dd></>}
          </dl>
          <div className="flex flex-col gap-3 rounded-md border p-3">
            {FIELDS.map(([k, name]) => (
              <section key={k}>
                <h3 className="text-xs font-semibold text-muted-foreground">{name}</h3>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm">{v[k].trim()}</p>
              </section>
            ))}
          </div>
          {sendErr && (
            <div role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-label text-destructive-ink">
              <p>{sendErr}</p>
              {sendErr !== CHECK_FAILED && <p className="mt-1">{MH_SAFE}</p>}
            </div>
          )}
          {lbNote && <p className="text-label text-muted-foreground">{lbNote}</p>}
          {prog && (
            <ul aria-live="polite" className="text-label text-muted-foreground">
              <li>MagangHub: {prog.mh}</li>
              <li>Logbook: {prog.lb}</li>
            </ul>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirming(false)}>Ubah</Button>
            <Button disabled={sending} onClick={() => void sendViaExtension()}>
              {sending ? 'Mengirim…' : `${sendErr ? 'Kirim ulang' : 'Kirim'} ke MagangHub${lbWill ? ' dan Logbook' : ''}`}
            </Button>
          </div>
        </section>
      )}
      {/* Stays mounted while the review shows, so Ubah returns to the same form and map. */}
      <form onSubmit={submit} hidden={confirming}>
        <div className="grid grid-cols-2 gap-x-3">
          <div className="mb-3 space-y-1">
            <Label htmlFor="mh-date" className={LABEL}>Tanggal</Label>
            <Input id="mh-date" value={fmtDate(date)} readOnly aria-readonly className={READ_ONLY} />
          </div>
          <div className="mb-3 space-y-1">
            <Label htmlFor="mh-status" className={LABEL}>Status</Label>
            <Input id="mh-status" value="Hadir" readOnly aria-readonly className={READ_ONLY} />
          </div>
        </div>
        <LocationPicker value={point} shown={at} onChange={setPoint} visible={visible} />
        <GenerateLog value={v} onChange={setV} onBusy={setGenerating} />
        {FIELDS.map(([k, name]) => {
          const s = fieldState(v[k])
          return (
            <div key={k} className="mb-3 space-y-1">
              <Label htmlFor={`mh-${k}`} className={LABEL}>{name} <span className="text-destructive-ink" aria-hidden>*</span></Label>
              <Textarea id={`mh-${k}`} aria-required rows={2} value={v[k]} readOnly={generating} aria-busy={generating || undefined}
                // Greyed and locked while DeepSeek writes; what was typed stays until the result replaces it.
                className={`min-h-[70px] ${generating ? 'cursor-not-allowed bg-muted text-muted-foreground' : ''}`}
                onChange={(e) => setV({ ...v, [k]: e.target.value })} />
              <p aria-live="polite" className={`text-xs tabular-nums ${s.ok ? 'text-success-ink' : s.count ? 'text-warning-ink' : 'text-muted-foreground'}`}>
                {s.ok ? `✓ ${s.count} karakter` : s.count ? `${s.count} / ${MIN_CHARS} karakter · kurang ${s.missing}` : `0 / ${MIN_CHARS} karakter`}
              </p>
            </div>
          )
        })}
        <LogbookRow lb={lb} />
        <div className="flex items-center gap-3 max-md:sticky max-md:bottom-[calc(4rem+env(safe-area-inset-bottom))] max-md:z-10 max-md:-mx-5 max-md:border-t max-md:bg-card max-md:px-5 max-md:py-3">
              {today === 'checking' ? <span className="text-xs text-muted-foreground">Memeriksa log hari ini…</span>
                : offline ? <span className="text-xs text-muted-foreground">Butuh koneksi internet.</span>
                : !canSend ? <span className="text-xs text-muted-foreground">Hubungkan MagangHub dulu untuk mengirim.</span>
                : today === 'error' ? (
                  <span className="flex items-center gap-2 text-xs text-warning-ink">
                    {CHECK_FAILED}
                    <Button type="button" variant="outline" size="sm" className="h-6 rounded-md px-2 text-xs font-semibold" onClick={() => void check()}>Cek lagi</Button>
                  </span>
                ) : left > 0 && <span className="text-xs text-muted-foreground">Lengkapi {left} isian lagi</span>}
              <span className="flex-1" />
              <Button type="button" variant="ghost" disabled={empty || generating} onClick={clearForm}>Kosongkan</Button>
              <Button type="submit" disabled={left > 0 || today !== 'ok' || generating || !canSend || offline}>Kirim log</Button>
        </div>
      </form>
      </>)}
      </div>
    </section>
  )
}
