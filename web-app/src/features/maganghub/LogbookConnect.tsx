import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/** Email and the 6-digit Logbook PIN. No <form>: it can sit inside the MagangHub form. The PIN checks itself at 6 digits. */
export function LogbookConnect({ connect, onDone, onSkip, defaultEmail }: {
  connect: (email: string, pin: string) => Promise<string>; onDone: () => void; onSkip?: () => void; defaultEmail?: string
}) {
  const [email, setEmail] = useState(defaultEmail ?? '')
  const [pin, setPin] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const tried = useRef('') // the last complete PIN sent, so a re-render never checks it twice

  async function hubungkan(p = pin) {
    if (busy) return
    if (!email.trim()) return setErr('Isi email Logbook dulu.')
    if (p.length !== 6) return setErr('PIN Logbook 6 angka.')
    tried.current = p
    setBusy(true); setErr('')
    const e = await connect(email, p)
    setBusy(false)
    if (e) return setErr(e)
    setPin(''); onDone()
  }
  useEffect(() => { if (pin.length === 6 && tried.current !== pin && email.trim()) void hubungkan(pin) }, [pin]) // eslint-disable-line react-hooks/exhaustive-deps
  const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); void hubungkan() } }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Label htmlFor="lb-email">Email</Label>
        <Input id="lb-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={enter} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="lb-pin">PIN</Label>
        <div className="flex gap-2">
          <Input id="lb-pin" type={show ? 'text' : 'password'} inputMode="numeric" autoComplete="current-password" maxLength={6}
            value={pin} aria-invalid={err && pin ? true : undefined} aria-describedby={err ? 'lb-pin-err' : undefined}
            className="tracking-[0.3em]" onKeyDown={enter}
            onChange={(e) => { setErr(''); setPin(e.target.value.replace(/\D/g, '').slice(0, 6)) }} />
          <Button type="button" variant="outline" aria-pressed={show} onClick={() => setShow(!show)}>Tampilkan PIN</Button>
        </div>
        {err && <p id="lb-pin-err" role="alert" className="text-label text-destructive-ink">{err}</p>}
      </div>
      <p className="text-label text-muted-foreground">Disimpan hanya di browser ini. Dikirim langsung ke situs Logbook.</p>
      <div className="flex flex-wrap justify-end gap-2">
        {onSkip && <Button type="button" variant="ghost" onClick={onSkip}>Saya tidak pakai Logbook</Button>}
        <Button type="button" disabled={busy} onClick={() => void hubungkan()}>{busy ? 'Memeriksa…' : 'Hubungkan Logbook'}</Button>
      </div>
    </div>
  )
}
