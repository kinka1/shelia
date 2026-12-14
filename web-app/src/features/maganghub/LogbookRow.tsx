import { LogbookConnect } from './LogbookConnect'
import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Logbook } from './useLogbook'

const SMALL = 'h-6 rounded-md px-2 text-xs font-semibold'

/** The logbook line in the MagangHub card: connect and status (Keluar is in the account menu); with sendText, a send of its own. */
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
    
  </>)

  return (
    <div id="form-logbook" className="mb-3 flex scroll-mt-20 flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-label">
      {body}
      <ConnectDialog open={open} onOpenChange={setOpen} connect={lb.connect} defaultEmail={lb.auth?.email} />
    </div>
  )
}

/** No <form>: this sits inside the MagangHub form and must not submit it. */
function ConnectDialog({ open, onOpenChange, connect, defaultEmail }: {
  open: boolean; onOpenChange: (o: boolean) => void; connect: Logbook['connect']; defaultEmail?: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Hubungkan Logbook</DialogTitle>
          <DialogDescription>Email dan PIN disimpan hanya di browser ini, seperti token Shelia dan MagangHub.</DialogDescription>
        </DialogHeader>
        <LogbookConnect connect={connect} defaultEmail={defaultEmail} onDone={() => { onOpenChange(false); toast.success('Logbook terhubung') }} />
      </DialogContent>
    </Dialog>
  )
}
