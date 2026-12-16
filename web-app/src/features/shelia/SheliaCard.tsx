import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { RELOAD_CODES, buildAttendForm, fmtMeters, fmtTime, shiftLabel, successText } from '@/lib/attendance'
import { waitLines, type FaceCheck } from '@/lib/faceQueue'
import { errorText, sheliaApi, type ApiError } from '@/lib/shelia'
import { extRemind, remindSchedule } from '@/lib/extension'
import { CameraCapture } from './CameraCapture'
import { SessionNotes } from './Sessions'
import type { useToday } from './useToday'

const hhmm = (t: unknown) => (typeof t === 'string' ? t.slice(0, 5) : '?')

/** Sudah absen masuk hari ini: bagian Shelia dianggap selesai dan dilipat. */
import { sheliaDone } from '@/features/today/dayModel'
export { sheliaDone }

function Note({ tone, children }: { tone: 'warning' | 'destructive' | 'info'; children: React.ReactNode }) {
  const cls = { warning: 'bg-warning/10 text-warning-ink', destructive: 'bg-destructive/10 text-destructive-ink', info: 'bg-info/10 text-info-ink' }[tone]
  return (
    <div role="alert" className={`flex gap-2 whitespace-pre-line rounded-md px-3 py-2 text-label ${cls}`}>
      <AlertTriangle className="mt-0.5 size-4 shrink-0" /> <div>{children}</div>
    </div>
  )
}

const photoName = (p: Blob) => (p instanceof File && p.name ? p.name : p.type === 'image/png' ? 'selfie.png' : 'selfie.jpg')

export function SheliaCard({ today, shifts, loading, reload, error, check = null, setCheck = () => {}, offline = false, visible = true }:
  Omit<ReturnType<typeof useToday>, 'check' | 'setCheck'> & { check?: FaceCheck | null; setCheck?: (c: FaceCheck | null) => void; offline?: boolean; visible?: boolean }) {
  const [shiftId, setShiftId] = useState('')
  const [reason, setReason] = useState('')
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [busy, setBusy] = useState('')
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (shifts.length === 1) setShiftId(shifts[0].id)
    else if (!shifts.some((s) => s.id === shiftId)) setShiftId('')
  }, [shifts]) // eslint-disable-line react-hooks/exhaustive-deps

  const kind = today?.next_action
  const canAttend = kind === 'check_in' || kind === 'check_out'
  const isIn = kind === 'check_in'
  const faceOn = today?.setup?.face_enrolled === true
  const faceBroken = today?.setup?.face_enrolled === false
  const needShift = isIn && shifts.length > 0
  const blockedOutside = !!today?.is_outside_location && today?.allow_outside_site === false
  // One key per selfie: a double tap or a retry of the same send writes once (Shelia's Idempotency-Key).
  const idem = useMemo(() => crypto.randomUUID(), [photo]) // eslint-disable-line react-hooks/exhaustive-deps
  // A new verdict wants a new selfie: an old one (and its key) would only replay the earlier answer.
  useEffect(() => { setPhoto(null) }, [check?.id, check?.status])
  const recent: string[] = today?.required_note && Array.isArray(today.recent_reasons) ? today.recent_reasons.filter(Boolean).map(String) : []

  /** Sends a clock; on a face site the answer holds a queued face check, tracked until its verdict. */
  async function send(clockIn: boolean, extra: { photo?: Blob; bypassToken?: string; reason?: string }) {
    setBusy(extra.bypassToken ? 'Mengirim…' : clockIn ? 'Mengirim check-in…' : 'Mengirim check-out…')
    try {
      const res = await sheliaApi(`/v2/attendance/${clockIn ? 'check-in' : 'check-out'}`, {
        method: 'POST', action: clockIn ? 'Absen masuk' : 'Absen pulang', headers: { 'Idempotency-Key': idem },
        form: buildAttendForm({
          isIn: clockIn, shiftId: clockIn && needShift ? shiftId : undefined, attendanceId: today.active_session?.attendance_id,
          reason: extra.reason, bypassToken: extra.bypassToken, photo: extra.photo, photoName: extra.photo && photoName(extra.photo),
        }),
      })
      setPhoto(null); setReason('')
      const fc: FaceCheck | undefined = res?.data?.face_check
      if (fc && (fc.status === 'pending' || fc.status === 'retake_needed')) return setCheck(fc)
      setCheck(null)
      toast.success(successText(clockIn, res))
      await reload()
    } catch (err) {
      const e2 = err as ApiError
      if (e2.status === 401) return
      setFormError(errorText(e2))
      // A refused retake or bypass may mean the check moved on (HR took it): read the day again.
      if (check || (e2.code && RELOAD_CODES.has(e2.code))) void reload()
    } finally {
      setBusy('')
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setFormError('')
    if (needShift && !shiftId) return setFormError('Pilih shift dulu.')
    const r = reason.trim()
    if (today.required_note && (r.length < 10 || r.length > 255)) return setFormError('Alasan wajib diisi, 10 sampai 255 karakter.')
    if (faceOn && !photo) return setFormError('Ambil foto wajah dulu.')
    await send(isIn, { photo: photo ?? undefined, reason: today.required_note ? r : undefined })
  }

  const shift = shifts.find((x) => x.id === shiftId)
  const times = JSON.stringify(remindSchedule(shift))
  // The picked (or only) shift sets the reminder times in the extension.
  useEffect(() => { const t = JSON.parse(times); if (t) void extRemind({ schedule: t }) }, [times])
  const outside = !!today?.is_outside_location
  // Satu baris pendek, seperti "Log harian" di MagangHub: langkahnya, shift, dan posisi terhadap area.
  const subtitle = [
    isIn ? 'Absen masuk' : kind === 'check_out' ? 'Absen pulang' : 'Absen kantor',
    shift && `Shift ${shift.name} ${hhmm(shift.check_in_start)}-${hhmm(shift.check_out_end)}`,
    today?.distance_meters != null && !outside && 'di dalam area',
  ].filter(Boolean).join(' · ')
  // check-out still pending → keep the form open so the afternoon action isn't hidden
  const done = sheliaDone(today) && kind !== 'check_out' && !check // an open face check always shows
  const sessions: any[] = Array.isArray(today?.sessions) ? today.sessions : []
  const last = sessions[sessions.length - 1]
  const inAt = fmtTime(last?.check_in_time, last?.work_date)
  const summary = `Selesai untuk hari ini${inAt !== '-' ? ` · masuk ${inAt}` : ''}`
  return (
    <section>
      <h2 className="text-base font-semibold">{isIn ? 'Absen masuk' : kind === 'check_out' ? 'Absen pulang' : 'Absen'}</h2>
      <div>
      {done ? (
        <div className="mt-1 flex items-center gap-2 text-label">
          <CheckCircle2 className="size-4 shrink-0 text-success-ink" aria-hidden />
          <span>{summary}</span>
        </div>
      ) : null}
      {done ? error && <div className="mt-2"><Note tone="destructive">{error}</Note></div> : (<>
      {today && (
        <div className="mb-3 mt-0.5">
          <p className="text-label text-muted-foreground">
            {subtitle}
            {outside && <span className="font-medium text-warning-ink"> · di luar area ({fmtMeters(today.distance_meters)} dari kantor)</span>}
          </p>
        </div>
      )}
      <div className="space-y-3">
        {error && <Note tone="destructive">{error}</Note>}
        {error && !today && <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => void reload()}>Coba lagi</Button>}
        {loading && !today && <Skeleton className="h-40 w-full" />}
        {today && (
          <>
            {today.missed_check_out && (
              <Note tone="warning">
                Sesi {today.missed_check_out.session_no ?? ''} tanggal {today.missed_check_out.work_date || '-'} belum di-check-out dan sudah lewat batasnya. Ajukan koreksi absen.
              </Note>
            )}
            {faceBroken && <Note tone="destructive">Foto wajah di HRIS belum ada atau tidak bisa dipakai. Perbarui foto profil di HRIS agar bisa absen.</Note>}
            {check && (
              <div className="space-y-3">
                {check.status === 'pending' ? (
                  <div role="status" className="space-y-1 rounded-md bg-info/10 px-3 py-2 text-label text-info-ink">
                    <p className="flex items-center gap-2 font-semibold"><LoaderCircle className="size-4 animate-spin" aria-hidden />Memverifikasi wajah…</p>
                    {waitLines(check).length > 0 && <p className="tabular-nums">{waitLines(check).join(' · ')}</p>}
                    <p>Halaman boleh ditutup; hasilnya muncul saat dibuka lagi.</p>
                  </div>
                ) : (<>
                  <Note tone="warning">
                    <p>Wajah belum cocok. Ambil foto ulang.</p>
                    <p>Sisa percobaan hari ini: {check.attempts_remaining}</p>
                  </Note>
                  {visible && <CameraCapture photo={photo} onPhoto={setPhoto} onError={setFormError} />}
                  {formError && <Note tone="destructive">{formError}</Note>}
                  <Button type="button" className="w-full" disabled={!photo || !!busy || offline}
                    onClick={() => { setFormError(''); void send(check.kind === 'check_in', { photo: photo! }) }}>{busy || 'Kirim foto ulang'}</Button>
                  {check.bypass_allowed && check.bypass_token && (
                    <Button type="button" variant="outline" className="w-full" disabled={!!busy || offline}
                      onClick={() => { setFormError(''); void send(check.kind === 'check_in', { bypassToken: check.bypass_token!, photo: photo ?? undefined }) }}>
                      Absen tanpa verifikasi wajah (ditinjau HR)
                    </Button>
                  )}
                </>)}
              </div>
            )}
            {canAttend && !check && (
              <form onSubmit={submit} className="space-y-3">
                {needShift && shifts.length > 1 && (
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-muted-foreground">Shift</Label>
                    <Select value={shiftId} onValueChange={setShiftId}>
                      <SelectTrigger><SelectValue placeholder="Pilih shift" /></SelectTrigger>
                      <SelectContent>{shifts.map((s) => <SelectItem key={s.id} value={s.id}>{shiftLabel(s)}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                )}
                {/* Only while the panel shows: a hidden panel must never keep the camera on. */}
                {faceOn && visible && <CameraCapture photo={photo} onPhoto={setPhoto} onError={setFormError} />}
                {today.required_note && (
                  <div className="space-y-1">
                    <Label htmlFor="reason" className="text-xs font-semibold text-muted-foreground">Alasan</Label>
                    <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} className="min-h-[70px]" />
                    {recent.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {recent.map((x) => <Button key={x} type="button" size="sm" variant="outline" onClick={() => setReason(x)}>{x}</Button>)}
                      </div>
                    )}
                  </div>
                )}
                {blockedOutside && <Note tone="destructive">Koordinat absen berada di luar area site ({fmtMeters(today.distance_meters)}), dan site ini tidak mengizinkan absen dari luar area.</Note>}
                {formError && <Note tone="destructive">{formError}</Note>}
                {(
                  <div className="max-md:sticky max-md:bottom-[calc(4rem+env(safe-area-inset-bottom))] max-md:z-10 max-md:-mx-5 max-md:border-t max-md:bg-card max-md:px-5 max-md:py-3">
                  <Button type="submit" className="w-full" disabled={!!busy || blockedOutside || faceBroken || offline}>
                    {busy || (isIn ? 'Check-in' : 'Check-out')}
                  </Button>
                  </div>
                )}
              </form>
            )}
            <SessionNotes sessions={sessions} />
          </>
        )}
      </div>
      </>)}
      </div>
    </section>
  )
}
