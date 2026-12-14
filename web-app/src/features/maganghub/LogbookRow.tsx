import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Logbook } from './useLogbook'

const SMALL = 'h-6 rounded-md px-2 text-xs font-semibold'

/** The logbook line in the MagangHub card: connect, status, Keluar; with sendText, a send of its own. */
export function LogbookRow({ lb, sendText }: { lb: Logbook; sendText?: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  async function kirim() {
    if (busy || !sendText?.trim()) return
    setBusy(true)
    const r = await lb.send(sendText)
    setBusy(false)
    if ('ok' in r) toast.success('Logbook terisi')
  }
  const ulang = (
    <Button type="button" variant="outline" size="sm" className={SMALL} onClick={() => setOpen(true)}>Hubungkan ulang</Button>
  )
  const keluar = (
    <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs" aria-label="Keluar dari Logbook"
      onClick={() => { lb.disconnect(); toast('Keluar dari Logbook di halaman ini') }}>Keluar</Button>
  )
  let body
  if (lb.status === 'none') body = (<>
    <span className="text-muted-foreground">Logbook belum terhubung</span>
    <span className="flex-1" />
    <Button type="button" variant="outline" size="sm" className={SMALL} onClick={() => setOpen(true)}>Hubungkan</Button>
  </>)
  else if (lb.status === 'checking') body = <span className="text-muted-foreground">Memeriksa logbook hari ini…</span>
  else if (lb.status === 'sent') body = (<>
    <CheckCircle2 className="size-4 shrink-0 text-success-ink" aria-hidden />
    <span>Logbook terisi</span>
  </>)
  else if (lb.status === 'error') body = (<>
    <span className="text-warning-ink">Belum bisa memastikan logbook hari ini: {lb.error}</span>
    <span className="flex-1" />
    <Button type="button" variant="outline" size="sm" className={SMALL} onClick={lb.recheck}>Cek lagi</Button>
    {ulang}
    {keluar}
  </>)
  else if (sendText !== undefined) body = (<>
    <span>Logbook belum diisi</span>
    <span className="flex-1" />
    <Button type="button" size="sm" className={SMALL} disabled={busy || !sendText.trim()} onClick={() => void kirim()}>
      {busy ? 'Mengirim…' : 'Kirim ke Logbook'}
    </Button>
    {lb.error && <>
      <p role="alert" className="w-full text-xs text-destructive-ink">{lb.error}</p>
      {ulang}
    </>}
  </>)
  else body = (<>
    <span className="text-muted-foreground">Juga dikirim ke Logbook · {lb.auth?.user.nama || lb.auth?.email}</span>
    <span className="flex-1" />
    {keluar}
  </>)

  return (
    <div id="form-logbook" className="mb-3 flex scroll-mt-20 flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-[13px]">
      {body}
      <ConnectDialog open={open} onOpenChange={setOpen} connect={lb.connect} defaultEmail={lb.auth?.email} />
    </div>
  )
}

/** No <form>: this sits inside the MagangHub form and must not submit it. */
function ConnectDialog({ open, onOpenChange, connect, defaultEmail }: {
  open: boolean; onOpenChange: (o: boolean) => void; connect: Logbook['connect']; defaultEmail?: string
}) {
  const [email, setEmail] = useState(defaultEmail ?? '') // Hubungkan ulang after a PIN change keeps the email
  const [pin, setPin] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function masuk() {
    if (busy) return
    if (!email.trim() || !pin) return setErr('Isi email dan PIN.')
    setBusy(true); setErr('')
    const e = await connect(email, pin)
    setBusy(false)
    if (e) return setErr(e)
    setPin(''); onOpenChange(false); toast.success('Logbook terhubung')
  }
  const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); void masuk() } }
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setErr('') }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Hubungkan Logbook</DialogTitle>
          <DialogDescription>Email dan PIN disimpan hanya di browser ini, seperti token Shelia dan MagangHub.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="lb-email">Email</Label>
            <Input id="lb-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={enter} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="lb-pin">PIN</Label>
            <Input id="lb-pin" type={show ? 'text' : 'password'} inputMode="numeric" autoComplete="off" value={pin}
              onChange={(e) => setPin(e.target.value)} onKeyDown={enter} />
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Tampilkan PIN
          </label>
          {err && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-[13px] text-destructive-ink">{err}</p>}
        </div>
        <DialogFooter>
          <Button type="button" disabled={busy} onClick={() => void masuk()}>{busy ? 'Memeriksa…' : 'Masuk'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
