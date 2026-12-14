import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { AlertCircle, CheckCircle2, Clock3, HelpCircle, Minus, MoreHorizontal, type LucideIcon } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useSession } from '@/features/session/SessionProvider'
import { useSetup } from '@/features/setup/SetupProvider'
import { clearSetup, type Health, type Step, type StepKey } from '@/features/setup/setupModel'
import { clearGenSettings, getGenSettings, setGenSettings } from '@/features/maganghub/GenerateSettings'
import { extAvailable, extError, extToken } from '@/lib/extension'
import { clearLbAuth, getLbAuth, setLbAuth } from '@/lib/logbook'
import { getMhToken, setMhToken, signOutMh } from '@/lib/maganghub'
import { remindPlatforms } from '@/lib/remindApi'
import { cn } from '@/lib/utils'

const PILL: Record<Health, { label: string; icon: LucideIcon; tint: string; ink: string }> = {
  ok: { label: 'Terhubung', icon: CheckCircle2, tint: 'bg-success/10', ink: 'text-success-ink' },
  soon: { label: 'Segera berakhir', icon: Clock3, tint: 'bg-warning/15', ink: 'text-warning-ink' },
  action: { label: 'Perlu tindakan', icon: AlertCircle, tint: 'bg-destructive/10', ink: 'text-destructive-ink' },
  unset: { label: 'Belum diatur', icon: Minus, tint: 'border border-dashed', ink: 'text-muted-foreground' },
  unknown: { label: 'Belum bisa dicek', icon: HelpCircle, tint: 'bg-warning/15', ink: 'text-warning-ink' },
}
const PURPOSE: Record<StepKey, string> = {
  shelia: 'Absen masuk dan pulang.',
  ext: 'Mengirim log dari halaman MagangHub dan menyalakan pengingat.',
  mh: 'Log harian program magang.',
  telegram: 'Tabel absen dan pengingat untuk semua peserta.',
  generate: 'Menulis draf log dari commit hari ini.',
  logbook: 'Logbook kantor, kalau mentor memakainya.',
}
const UNDO = 10_000

export default function Koneksi() {
  const { setup, update, remind, refreshMh, stored } = useSetup()
  const { logout } = useSession()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState(false)
  // useExtension stays "found" once it answered; this page asks again, so a removed extension shows here.
  const [extGone, setExtGone] = useState(false)
  useEffect(() => { void extAvailable().then((v) => setExtGone(!v && setup.steps[1].state === 'done')) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const rows: Step[] = setup.steps.map((s) => (s.key === 'ext' && extGone ? { ...s, state: 'open', health: 'action', detail: 'Ekstensi tidak menjawab' } : s))
  const apply = rows.filter((s) => s.state !== 'na' && s.state !== 'skipped')
  const broken = rows.find((s) => s.health === 'action')

  const reconnectMh = async () => {
    const r = await extToken(true)
    if ('ok' in r && r.ok && r.token) { setMhToken(r.token); refreshMh(); toast.success('MagangHub terhubung') } else toast.error(extError(r))
  }
  const fix: Partial<Record<StepKey, ReactNode>> = {
    shelia: <Link to="/" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Masuk lagi</Link>,
    ext: <Link to="/siapkan" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Pasang ekstensi</Link>,
    mh: <Button type="button" size="sm" variant="outline" onClick={() => void reconnectMh()}>Sambungkan lagi</Button>,
    telegram: remind.me?.invite ? <a href={remind.me.invite} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Buka channel</a> : undefined,
    generate: <Link to="/siapkan" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Atur</Link>,
    logbook: <Link to="/siapkan" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Hubungkan</Link>,
  }
  // Putuskan keeps the value in memory for 10 s, so Batalkan can put it back.
  const putuskan: Partial<Record<StepKey, { label: string; run: () => void }>> = {
    shelia: { label: 'Keluar dari Shelia', run: () => { void logout(); toast('Keluar dari Shelia') } },
    mh: { label: 'Putuskan', run: () => {
      const token = getMhToken(), draft = localStorage.getItem('maganghub.draft')
      signOutMh(); void remindPlatforms({ maganghub: false }); refreshMh()
      toast('MagangHub diputus', { duration: UNDO, action: { label: 'Batalkan', onClick: () => {
        if (token) setMhToken(token)
        if (draft) localStorage.setItem('maganghub.draft', draft)
        void remindPlatforms({ maganghub: true }); refreshMh()
      } } })
    } },
    telegram: { label: 'Tandai belum gabung', run: () => update({ telegram: undefined }) },
    generate: { label: 'Hapus pengaturan', run: () => {
      const before = getGenSettings(), check = stored.genCheck
      clearGenSettings(); update({ genCheck: undefined })
      toast('Pengaturan Generate dihapus', { duration: UNDO, action: { label: 'Batalkan', onClick: () => { if (before) setGenSettings(before); update({ genCheck: check }) } } })
    } },
    logbook: { label: 'Putuskan', run: () => {
      const before = getLbAuth()
      clearLbAuth(); update({})
      toast('Logbook diputus', { duration: UNDO, action: { label: 'Batalkan', onClick: () => { if (before) setLbAuth(before); update({}) } } })
    } },
  }
  async function wipe() {
    setConfirm(false)
    signOutMh(); clearLbAuth(); clearGenSettings()
    void remindPlatforms({ maganghub: false })
    await logout()
    try { localStorage.removeItem('shelia.lastNik') } catch { /* storage blocked */ }
    clearSetup()
    navigate('/masuk')
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-xl font-semibold tracking-[-0.02em]">Koneksi</h1>
        <span className="text-sm text-muted-foreground">{apply.filter((s) => s.health === 'ok').length} dari {apply.length} sehat</span>
        <span className="flex-1" />
        {broken && <a href={`#conn-${broken.key}`} className={buttonVariants()}>Perbaiki {broken.label.replace('Masuk ke ', '')}</a>}
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_minmax(260px,320px)]">
        <ul className="flex flex-col divide-y rounded-lg border bg-card">
          {rows.map((s) => {
            const p = PILL[s.state === 'skipped' || s.state === 'na' ? 'unset' : s.health]
            const m = putuskan[s.key]
            return (
              <li key={s.key} id={`conn-${s.key}`} data-conn className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-[14rem] flex-1">
                  <h2 className="text-sm font-semibold">{s.label}</h2>
                  <p className="text-label text-muted-foreground">{PURPOSE[s.key]}</p>
                  <p className="text-label">{s.detail}</p>
                </div>
                {s.state !== 'na' && (
                  <span className={cn('flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold transition-colors duration-state', p.tint, p.ink)}>
                    <p.icon className="size-3.5" aria-hidden />{p.label}
                  </span>
                )}
                {s.health !== 'ok' && s.state !== 'na' && s.state !== 'skipped' && fix[s.key]}
                {m && (s.state === 'done' || s.key === 'mh' && s.health === 'action') && (
                  <DropdownMenu>
                    <DropdownMenuTrigger aria-label={`Pilihan ${s.label}`} className="grid size-8 place-items-center rounded-md hover:bg-muted">
                      <MoreHorizontal className="size-4" aria-hidden />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end"><DropdownMenuItem onSelect={m.run}>{m.label}</DropdownMenuItem></DropdownMenuContent>
                  </DropdownMenu>
                )}
              </li>
            )
          })}
        </ul>
        <aside className="flex flex-col gap-2 rounded-lg border bg-card p-4 text-label">
          <h2 className="text-sm font-semibold">Disimpan di mana?</h2>
          <p>Token, PIN dan key disimpan hanya di browser ini. Phoenix tidak menyimpan password Shelia.</p>
          <p>Logbook dikirim langsung ke situs Logbook. Yang dikirim ke DeepSeek hanya pesan commit dan nama file, bukan kode.</p>
          <p className="text-muted-foreground">Tidak dienkripsi. Pakai Phoenix di laptop sendiri.</p>
        </aside>
      </div>
      <Button type="button" variant="ghost" className="self-start text-destructive-ink" onClick={() => setConfirm(true)}>Keluar dan hapus semua</Button>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus semua dari browser ini?</DialogTitle>
            <DialogDescription>Akun Shelia, MagangHub dan Logbook Anda tidak berubah. Yang dihapus dari browser ini:</DialogDescription>
          </DialogHeader>
          <ul className="list-disc pl-5 text-sm">
            <li>Sesi Shelia</li><li>Token MagangHub dan draf log</li><li>Email dan PIN Logbook</li><li>Pengaturan Generate</li><li>Langkah Siapkan Phoenix</li>
          </ul>
          <DialogFooter>
            <Button type="button" variant="outline" autoFocus onClick={() => setConfirm(false)}>Batal</Button>
            <Button type="button" variant="destructive" onClick={() => void wipe()}>Hapus semua dari browser ini</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
